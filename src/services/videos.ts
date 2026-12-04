import { errMsg, getClient, supabaseAnonKey, supabaseUrl } from "@/lib/supabase";
import { PLATFORM_KEYS, type NewVideoInput, type PlatformKey, type PlatformMeta, type VideoDraft, type VideoStatus } from "@/types";

interface ContentRow { platform: PlatformKey; title: string | null; description: string | null; tags: string | null; caption: string | null; hashtags: string | null }
interface VideoRow {
  id: string; workspace_id: string; title: string; description: string; hashtags: string; keywords: string; status: VideoStatus;
  file_path: string | null; file_name: string | null; file_size: number | null; cover_path: string | null; created_at: string;
  platform_content: ContentRow[];
}

const clean = (m: PlatformMeta = {}) => ({
  title: m.title || null, description: m.description || null, tags: m.tags || null, caption: m.caption || null, hashtags: m.hashtags || null,
});
const ext = (f: File) => (f.name.split(".").pop() ?? "bin").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5) || "bin";

function toVideo(r: VideoRow): VideoDraft {
  const meta = Object.fromEntries(PLATFORM_KEYS.map((k) => [k, {}])) as Record<PlatformKey, PlatformMeta>;
  for (const c of r.platform_content ?? []) {
    meta[c.platform] = Object.fromEntries(Object.entries({ title: c.title, description: c.description, tags: c.tags, caption: c.caption, hashtags: c.hashtags }).filter(([, v]) => v)) as PlatformMeta;
  }
  return {
    id: r.id, title: r.title, description: r.description, hashtags: r.hashtags, keywords: r.keywords,
    platforms: (r.platform_content ?? []).map((c) => c.platform), meta,
    fileName: r.file_name, fileSize: r.file_size, thumbnailName: r.cover_path?.split("/").pop() ?? null,
    filePath: r.file_path, coverPath: r.cover_path, status: r.status, createdAt: r.created_at,
  };
}

// Uses XMLHttpRequest because fetch() can't report upload progress.
async function upload(bucket: "videos" | "covers", path: string, file: File, onProgress?: (n: number) => void) {
  const { data } = await getClient().auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("Your session expired. Sign in again.");
  const target = `${supabaseUrl}/storage/v1/object/${bucket}/${path.split("/").map(encodeURIComponent).join("/")}`;
  await new Promise<void>((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open("POST", target);
    x.setRequestHeader("Authorization", `Bearer ${token}`);
    x.setRequestHeader("apikey", supabaseAnonKey);
    x.setRequestHeader("Content-Type", file.type);
    x.setRequestHeader("x-upsert", "false");
    x.upload.onprogress = (e) => { if (e.lengthComputable) onProgress?.(e.loaded / e.total); };
    x.onload = () => {
      if (x.status >= 200 && x.status < 300) return resolve();
      let msg = `Upload failed (${x.status}).`;
      try { const j = JSON.parse(x.responseText); if (j.message) msg = j.message; } catch { /* default */ }
      reject(new Error(x.status === 413 ? "The file is larger than your storage limit allows." : msg));
    };
    x.onerror = () => reject(new Error("Network error during upload. Check your connection and try again."));
    x.send(file);
  });
}

async function removeObjects(paths: (string | null)[]) {
  const sb = getClient();
  const v = paths.filter((p): p is string => !!p);
  if (!v.length) return;
  await Promise.all([sb.storage.from("videos").remove(v), sb.storage.from("covers").remove(v)]);
}

export const videosService = {
  async list(workspaceId: string): Promise<VideoDraft[]> {
    const { data, error } = await getClient().from("videos").select("*, platform_content(*)").eq("workspace_id", workspaceId).order("created_at", { ascending: false });
    if (error) throw new Error(errMsg(error));
    return (data as VideoRow[]).map(toVideo);
  },

  async create(workspaceId: string, userId: string, i: NewVideoInput): Promise<string> {
    const sb = getClient();
    const { data: v, error } = await sb.from("videos").insert({
      workspace_id: workspaceId, created_by: userId, title: i.title, description: i.description, hashtags: i.hashtags, keywords: i.keywords,
    }).select("id").single();
    if (error || !v) throw new Error(errMsg(error, "Couldn’t save the video."));
    const id = v.id as string;
    const paths: string[] = [];
    try {
      if (i.platforms.length) {
        const { error: e } = await sb.from("platform_content").insert(i.platforms.map((p) => ({ video_id: id, platform: p, ...clean(i.meta[p]) })));
        if (e) throw e;
      }
      const patch: Record<string, unknown> = {};
      if (i.cover) {
        const path = `${workspaceId}/${id}/cover-${crypto.randomUUID()}.${ext(i.cover)}`;
        await upload("covers", path, i.cover); paths.push(path); patch.cover_path = path;
      }
      if (i.file) {
        const path = `${workspaceId}/${id}/${crypto.randomUUID()}.${ext(i.file)}`;
        await upload("videos", path, i.file, i.onProgress); paths.push(path);
        Object.assign(patch, { file_path: path, file_name: i.file.name, file_size: i.file.size, file_mime: i.file.type });
      }
      if (Object.keys(patch).length) {
        const { error: e } = await sb.from("videos").update(patch).eq("id", id);
        if (e) throw e;
      }
    } catch (e) {
      await removeObjects(paths).catch(() => {});
      await sb.from("videos").delete().eq("id", id);
      throw new Error(errMsg(e, "Couldn’t save the video."));
    }
    return id;
  },

  async remove(v: VideoDraft): Promise<void> {
    const sb = getClient();
    await removeObjects([v.filePath, v.coverPath]).catch(() => {});
    const { error } = await sb.from("videos").delete().eq("id", v.id);
    if (error) throw new Error(errMsg(error, "Couldn’t delete the video."));
  },

  async signedCoverUrl(path: string): Promise<string> {
    const { data, error } = await getClient().storage.from("covers").createSignedUrl(path, 3600);
    if (error || !data) throw new Error("Couldn’t load the thumbnail.");
    return data.signedUrl;
  },

  async signedUrl(path: string): Promise<string> {
    const { data, error } = await getClient().storage.from("videos").createSignedUrl(path, 3600);
    if (error || !data) throw new Error("Couldn’t load the preview.");
    return data.signedUrl;
  },
};
