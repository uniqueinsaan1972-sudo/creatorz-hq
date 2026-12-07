// Publer API client. Docs: https://publer.com/docs  (API needs a Publer Business plan.)
// Field names for network-specific video options come from Publer's schema pages; if Publer
// rejects a post, the exact message is saved on the job and shown on the Publishing page.
import { decrypt } from "./crypto.ts";
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";

const BASE = "https://app.publer.com/api/v1";

export const hdrs = (apiKey: string, workspaceId?: string): Record<string, string> => ({
  Authorization: `Bearer-API ${apiKey}`,
  Accept: "application/json",
  ...(workspaceId ? { "Publer-Workspace-Id": workspaceId } : {}),
});

async function call(path: string, apiKey: string, workspaceId: string | undefined, init: RequestInit = {}) {
  const r = await fetch(`${BASE}${path}`, { ...init, headers: { ...hdrs(apiKey, workspaceId), ...(init.headers ?? {}) } });
  const text = await r.text();
  let body: any = null;
  try { body = text ? JSON.parse(text) : null; } catch { /* not JSON */ }
  if (!r.ok) {
    const detail = body?.error ?? body?.message ?? body?.errors ?? text;
    if (r.status === 401 || r.status === 403) throw new Error("Publer rejected the API key (or this plan has no API access). Check it in Publer > Settings > API.");
    if (r.status === 429) throw new Error("Publer rate limit reached. Try again in a couple of minutes.");
    throw new Error(`Publer error ${r.status}: ${typeof detail === "string" ? detail : JSON.stringify(detail)}`.slice(0, 400));
  }
  return body;
}

export const listWorkspaces = (key: string): Promise<{ id: string; name: string }[]> =>
  call("/workspaces", key, undefined).then((b) => (Array.isArray(b) ? b : b?.workspaces ?? []));

export interface PublerAccount { id: string; provider: string; name: string; picture?: string }
export const listAccounts = (key: string, ws: string): Promise<PublerAccount[]> =>
  call("/accounts", key, ws).then((b) => (Array.isArray(b) ? b : b?.accounts ?? []));

export async function connectionFor(db: SupabaseClient, workspaceId: string) {
  const { data } = await db.from("publer_connections").select("*").eq("workspace_id", workspaceId).maybeSingle();
  if (!data) throw new Error("Publer isn’t connected. Add your API key in Settings.");
  return { apiKey: await decrypt(data.api_key_enc), publerWorkspaceId: data.publer_workspace_id as string };
}

async function waitForJob(key: string, ws: string, jobId: string, maxMs = 90_000) {
  const end = Date.now() + maxMs;
  while (Date.now() < end) {
    await new Promise((r) => setTimeout(r, 3000));
    const b = await call(`/job_status/${jobId}`, key, ws);
    const d = b?.data ?? b;
    const status = String(d?.status ?? "").toLowerCase();
    const failures = d?.payload?.failures ?? d?.result?.payload?.failures ?? [];
    if (failures.length) throw new Error(`Publer: ${failures.map((f: any) => `${f.provider ?? ""} ${f.message ?? ""}`.trim()).join("; ")}`.slice(0, 400));
    if (status === "failed") throw new Error("Publer couldn’t complete the post.");
    if (status === "complete" || status === "completed") return d;
  }
  throw new Error("Publer is still processing this post. Check Publer before retrying so you don’t post twice.");
}

export interface PublerPublishArgs {
  apiKey: string; publerWorkspaceId: string; publerAccountId: string; platform: string;
  title: string; text: string; fileUrl: string; fileName: string; mime: string | null;
}

export async function publerPublish(a: PublerPublishArgs): Promise<{ externalId: string }> {
  // 1) Upload the video to Publer (direct upload, up to 200 MB; this app caps uploads at 50 MB).
  const src = await fetch(a.fileUrl);
  if (!src.ok) throw new Error("Couldn’t read the video from storage.");
  const blob = await src.blob();
  const form = new FormData();
  form.append("file", new File([blob], a.fileName || "video.mp4", { type: a.mime ?? "video/mp4" }));
  const media = await call("/media", a.apiKey, a.publerWorkspaceId, { method: "POST", body: form });
  const mediaId = media?.id ?? media?.data?.id;
  if (!mediaId) throw new Error("Publer didn’t return a media id for the upload.");
  const m = [{ id: mediaId, type: "video" }];

  // 2) Network-specific body.
  const privacy = Deno.env.get("PUBLER_YOUTUBE_PRIVACY") ?? "public";
  const tiktokPrivacy = Deno.env.get("PUBLER_TIKTOK_PRIVACY") ?? "PUBLIC_TO_EVERYONE";
  const networks: Record<string, unknown> = {
    youtube: { type: "video", title: a.title.slice(0, 100), text: a.text.slice(0, 5000), media: m, details: { privacy } },
    instagram: { type: "reel", text: a.text.slice(0, 2200), media: m, details: { type: "reel", feed: true } },
    tiktok: { type: "video", title: a.title.slice(0, 90), text: a.text.slice(0, 2200), media: m,
      details: { privacy: tiktokPrivacy, comment: true, duet: true, stitch: true, promotional: false, paid: false } },
    facebook: { type: "video", title: a.title.slice(0, 255), text: a.text.slice(0, 5000), media: m },
  };
  const net = networks[a.platform];
  if (!net) throw new Error(`Publer posting isn’t set up for ${a.platform}.`);

  // 3) Publish now (the worker already waited for the scheduled time).
  const res = await call("/posts/schedule/publish", a.apiKey, a.publerWorkspaceId, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ bulk: { state: "scheduled", posts: [{ networks: { [a.platform]: net }, accounts: [{ id: a.publerAccountId }] }] } }),
  });
  const jobId = res?.job_id ?? res?.data?.job_id;
  if (!jobId) throw new Error("Publer didn’t return a job id for the post.");
  await waitForJob(a.apiKey, a.publerWorkspaceId, jobId);
  return { externalId: String(jobId) };
}
