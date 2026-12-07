import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { admin, audit, fail, HttpError, isUuid, requireRole, requireUser } from "../_shared/auth.ts";
import { cors, json } from "../_shared/cors.ts";
import { PROVIDERS } from "../_shared/providers.ts";

const ROLES = ["owner", "admin", "social_manager"];

async function history(db: SupabaseClient, job: { id: string; workspace_id: string; video_id: string; platform: string }, event: string, message?: string) {
  await db.from("publishing_history").insert({ job_id: job.id, workspace_id: job.workspace_id, video_id: job.video_id, platform: job.platform, event, message: message ?? null });
}

async function syncVideoStatus(db: SupabaseClient, videoId: string) {
  const { data } = await db.from("publishing_jobs").select("status").eq("video_id", videoId);
  const s = (data ?? []).map((j) => j.status);
  const status = s.some((x) => x === "queued" || x === "processing") ? "scheduled" : s.includes("published") ? "published" : s.includes("failed") ? "failed" : "draft";
  await db.from("videos").update({ status }).eq("id", videoId);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  try {
    const user = await requireUser(req);
    const body = await req.json();
    const db = admin();

    if (body.action === "schedule") {
      const { workspaceId, videoId } = body;
      const platforms: string[] = Array.isArray(body.platforms) ? body.platforms : [];
      if (!isUuid(workspaceId) || !isUuid(videoId) || platforms.length === 0) throw new HttpError(400, "Choose a video and at least one platform.");
      await requireRole(db, user.id, workspaceId, ROLES);

      const when = body.scheduledFor ? new Date(body.scheduledFor) : new Date();
      if (Number.isNaN(when.getTime())) throw new HttpError(400, "That date isn’t valid.");
      if (body.scheduledFor && when.getTime() < Date.now() - 60_000) throw new HttpError(400, "Pick a time in the future.");

      const { data: video } = await db.from("videos").select("id, file_path").eq("id", videoId).eq("workspace_id", workspaceId).maybeSingle();
      if (!video) throw new HttpError(404, "Video not found.");
      if (!video.file_path) throw new HttpError(400, "Upload the video file before scheduling.");

      const rows = [];
      for (const platform of platforms) {
        const p = PROVIDERS[platform];
        if (!p) throw new HttpError(400, `Unknown platform ${platform}.`);
        const { data: acc } = await db.from("social_accounts").select("id, via").eq("workspace_id", workspaceId).eq("platform", platform).maybeSingle();
        if (!acc) throw new HttpError(400, `Connect ${p.label} in Settings first.`);
        if (acc.via !== "publer" && (p.status !== "available" || !p.publish)) throw new HttpError(400, `${p.label} can’t publish yet. ${p.note}`);
        rows.push({ workspace_id: workspaceId, video_id: videoId, platform, account_id: acc.id, scheduled_for: when.toISOString(), created_by: user.id });
      }
      const { data: jobs, error } = await db.from("publishing_jobs").insert(rows).select("id, workspace_id, video_id, platform");
      if (error) throw new HttpError(409, error.code === "23505" ? "This video is already queued for one of those platforms." : "Couldn’t create the publishing job.");
      for (const j of jobs ?? []) await history(db, j, "queued", `Scheduled for ${when.toISOString()}`);
      await syncVideoStatus(db, videoId);
      await audit(db, workspaceId, user.id, "publish.scheduled", { videoId, platforms });
      return json({ ok: true, jobs: jobs?.length ?? 0 });
    }

    if (body.action === "retry" || body.action === "cancel" || body.action === "reschedule") {
      if (!isUuid(body.jobId)) throw new HttpError(400, "Invalid request.");
      const { data: job } = await db.from("publishing_jobs").select("id, workspace_id, video_id, platform, status").eq("id", body.jobId).maybeSingle();
      if (!job) throw new HttpError(404, "Job not found.");
      await requireRole(db, user.id, job.workspace_id, ROLES);

      if (body.action === "reschedule") {
        if (job.status !== "queued") throw new HttpError(400, "Only queued posts can be rescheduled.");
        const when = new Date(body.scheduledFor);
        if (Number.isNaN(when.getTime()) || when.getTime() < Date.now() - 60_000) throw new HttpError(400, "Pick a time in the future.");
        await db.from("publishing_jobs").update({ scheduled_for: when.toISOString() }).eq("id", job.id).eq("status", "queued");
        await history(db, job, "rescheduled", when.toISOString());
      } else if (body.action === "retry") {
        if (job.status !== "failed") throw new HttpError(400, "Only failed jobs can be retried.");
        const { error } = await db.from("publishing_jobs").update({ status: "queued", scheduled_for: new Date().toISOString(), last_error: null, finished_at: null }).eq("id", job.id).eq("status", "failed");
        if (error) throw new HttpError(409, "This video is already queued for that platform.");
        await history(db, job, "retried");
      } else {
        if (job.status !== "queued") throw new HttpError(400, "Only queued jobs can be cancelled.");
        await db.from("publishing_jobs").update({ status: "cancelled", finished_at: new Date().toISOString() }).eq("id", job.id).eq("status", "queued");
        await history(db, job, "cancelled");
      }
      await syncVideoStatus(db, job.video_id);
      await audit(db, job.workspace_id, user.id, `publish.${body.action}`, { jobId: job.id });
      return json({ ok: true });
    }
    throw new HttpError(400, "Unknown action.");
  } catch (e) { return fail(e); }
});
