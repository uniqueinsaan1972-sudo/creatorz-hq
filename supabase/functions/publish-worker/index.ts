import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { admin } from "../_shared/auth.ts";
import { decrypt, encrypt } from "../_shared/crypto.ts";
import { PROVIDERS } from "../_shared/providers.ts";
import { connectionFor, publerPublish } from "../_shared/publer.ts";

interface Job { id: string; workspace_id: string; video_id: string; platform: string; account_id: string | null }

// Invoked every minute by pg_cron (see supabase/cron.example.sql). Handles a small batch per run
// to stay inside Edge Function time limits. Failed jobs are NOT retried automatically, because
// re-uploading could create duplicate posts. Users retry from the Publishing page.
Deno.serve(async (req) => {
  const secret = Deno.env.get("WORKER_SECRET");
  if (!secret || req.headers.get("x-worker-secret") !== secret) return new Response("Forbidden", { status: 403 });
  const db = admin();
  const { data: jobs, error } = await db.rpc("claim_due_jobs", { batch: 1 });
  if (error) { console.error(error); return new Response("error", { status: 500 }); }
  for (const job of (jobs ?? []) as Job[]) await run(db, job);
  return new Response(JSON.stringify({ processed: (jobs ?? []).length }), { headers: { "Content-Type": "application/json" } });
});

async function log(db: SupabaseClient, job: Job, event: string, message?: string) {
  await db.from("publishing_history").insert({ job_id: job.id, workspace_id: job.workspace_id, video_id: job.video_id, platform: job.platform, event, message: message ?? null });
}

async function syncVideo(db: SupabaseClient, videoId: string) {
  const { data } = await db.from("publishing_jobs").select("status").eq("video_id", videoId);
  const s = (data ?? []).map((j) => j.status);
  const status = s.some((x) => x === "queued" || x === "processing") ? "scheduled" : s.includes("published") ? "published" : s.includes("failed") ? "failed" : "draft";
  await db.from("videos").update({ status }).eq("id", videoId);
}

async function run(db: SupabaseClient, job: Job) {
  try {
    const p = PROVIDERS[job.platform];
    if (!job.account_id) throw new Error("The account was disconnected. Reconnect it in Settings.");
    const { data: acct } = await db.from("social_accounts").select("id, via, external_id").eq("id", job.account_id).maybeSingle();
    if (!acct) throw new Error("The account was disconnected. Reconnect it in Settings.");
    const viaPubler = acct.via === "publer";
    if (!viaPubler && !p?.publish) throw new Error(`${p?.label ?? job.platform} publishing isn’t available yet.`);

    const { data: video } = await db.from("videos").select("*").eq("id", job.video_id).single();
    if (!video?.file_path) throw new Error("The video file is missing.");
    const { data: pc } = await db.from("platform_content").select("*").eq("video_id", video.id).eq("platform", job.platform).maybeSingle();
    const { data: signed, error: se } = await db.storage.from("videos").createSignedUrl(video.file_path, 3600);
    if (se || !signed) throw new Error("Couldn’t read the video file.");
    const title = pc?.title || video.title;
    const description = [pc?.description || pc?.caption || video.description, pc?.hashtags || video.hashtags].filter(Boolean).join("\n\n");

    let result: { externalId: string; url?: string };
    if (viaPubler) {
      const c = await connectionFor(db, job.workspace_id);
      result = await publerPublish({
        apiKey: c.apiKey, publerWorkspaceId: c.publerWorkspaceId, publerAccountId: acct.external_id, platform: job.platform,
        title, text: description, fileUrl: signed.signedUrl, fileName: video.file_name ?? `${video.id}.mp4`, mime: video.file_mime,
      });
    } else {
      const { data: tok } = await db.from("social_tokens").select("*").eq("account_id", job.account_id).maybeSingle();
      if (!tok) throw new Error("No saved connection. Reconnect the account in Settings.");
      let access = await decrypt(tok.access_token_enc);
      if (tok.expires_at && new Date(tok.expires_at).getTime() < Date.now() + 120_000) {
        if (!tok.refresh_token_enc || !p.refresh) throw new Error("The connection expired. Reconnect the account in Settings.");
        const t = await p.refresh(await decrypt(tok.refresh_token_enc));
        access = t.access_token;
        await db.from("social_tokens").update({
          access_token_enc: await encrypt(access), expires_at: new Date(Date.now() + (t.expires_in ?? 3600) * 1000).toISOString(), updated_at: new Date().toISOString(),
        }).eq("account_id", job.account_id);
      }
      result = await p.publish!({
        accessToken: access, title, description, externalId: acct.external_id,
        tags: (pc?.tags || video.keywords || "").split(",").map((s: string) => s.trim()).filter(Boolean),
        fileUrl: signed.signedUrl, fileSize: video.file_size, mime: video.file_mime,
      });
    }
    await db.from("publishing_jobs").update({ status: "published", external_id: result.externalId, external_url: result.url ?? null, last_error: null, finished_at: new Date().toISOString() }).eq("id", job.id);
    await log(db, job, "published", result.url);
  } catch (e) {
    const msg = (e instanceof Error ? e.message : "Unknown error").slice(0, 500);
    console.error("job failed", job.id, msg);
    await db.from("publishing_jobs").update({ status: "failed", last_error: msg, finished_at: new Date().toISOString() }).eq("id", job.id);
    await log(db, job, "failed", msg);
  }
  await syncVideo(db, job.video_id);
}
