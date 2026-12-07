import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { admin, fail, HttpError, isUuid, requireRole, requireUser } from "../_shared/auth.ts";
import { cors, json } from "../_shared/cors.ts";
import { accessTokenFor } from "../_shared/tokens.ts";

// Pulls real YouTube numbers into analytics_snapshots (channel totals, one row per day) and
// video_stats (per video published through Creator HQ). Other platforms are not implemented.
async function syncWorkspace(db: SupabaseClient, workspaceId: string): Promise<{ synced: boolean; reason?: string }> {
  const { data: acc } = await db.from("social_accounts").select("id, last_synced_at").eq("workspace_id", workspaceId).eq("platform", "youtube").maybeSingle();
  if (!acc) return { synced: false, reason: "YouTube isn’t connected." };
  if (acc.last_synced_at && Date.now() - new Date(acc.last_synced_at).getTime() < 60_000) return { synced: false, reason: "Synced a moment ago." };

  const h = { Authorization: `Bearer ${await accessTokenFor(db, acc.id, "youtube")}` };
  const cr = await fetch("https://www.googleapis.com/youtube/v3/channels?part=statistics&mine=true", { headers: h });
  if (!cr.ok) throw new Error(`YouTube refused the analytics request (${cr.status}).`);
  const st = (await cr.json()).items?.[0]?.statistics;
  if (!st) throw new Error("YouTube returned no channel statistics.");

  await db.from("analytics_snapshots").upsert({
    workspace_id: workspaceId, platform: "youtube", captured_on: new Date().toISOString().slice(0, 10),
    subscribers: st.hiddenSubscriberCount ? null : Number(st.subscriberCount), views: Number(st.viewCount), videos: Number(st.videoCount),
  }, { onConflict: "workspace_id,platform,captured_on" });

  const { data: jobs } = await db.from("publishing_jobs").select("id, external_id").eq("workspace_id", workspaceId).eq("platform", "youtube").eq("status", "published").not("external_id", "is", null).limit(50);
  if (jobs?.length) {
    const vr = await fetch(`https://www.googleapis.com/youtube/v3/videos?part=statistics&id=${encodeURIComponent(jobs.map((j) => j.external_id).join(","))}`, { headers: h });
    if (vr.ok) {
      const byId = new Map<string, Record<string, string>>(((await vr.json()).items ?? []).map((i: { id: string; statistics: Record<string, string> }) => [i.id, i.statistics]));
      const rows = jobs.filter((j) => byId.has(j.external_id)).map((j) => {
        const s = byId.get(j.external_id)!;
        return { job_id: j.id, workspace_id: workspaceId, platform: "youtube", views: Number(s.viewCount ?? 0), likes: Number(s.likeCount ?? 0), comments: Number(s.commentCount ?? 0), updated_at: new Date().toISOString() };
      });
      if (rows.length) await db.from("video_stats").upsert(rows, { onConflict: "job_id" });
    }
  }
  await db.from("social_accounts").update({ last_synced_at: new Date().toISOString() }).eq("id", acc.id);
  return { synced: true };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  try {
    const db = admin();
    const secret = Deno.env.get("WORKER_SECRET");
    if (secret && req.headers.get("x-worker-secret") === secret) {
      const { data } = await db.from("social_accounts").select("workspace_id").eq("platform", "youtube");
      let ok = 0;
      for (const w of data ?? []) { try { if ((await syncWorkspace(db, w.workspace_id)).synced) ok++; } catch (e) { console.error("sync failed", w.workspace_id, e); } }
      return json({ synced: ok });
    }
    const user = await requireUser(req);
    const { workspaceId } = await req.json();
    if (!isUuid(workspaceId)) throw new HttpError(400, "Invalid request.");
    await requireRole(db, user.id, workspaceId, ["owner", "admin", "social_manager", "editor"]);
    try { return json(await syncWorkspace(db, workspaceId)); }
    catch (e) { throw new HttpError(502, e instanceof Error ? e.message : "Analytics sync failed."); }
  } catch (e) { return fail(e); }
});
