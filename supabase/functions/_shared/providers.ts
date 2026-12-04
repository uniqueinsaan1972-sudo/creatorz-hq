// Integration abstraction. To add a platform: add a Provider here (and a publish adapter once the
// platform has approved you for it). Nothing else in the app needs to change.
export interface TokenSet { access_token: string; refresh_token?: string; expires_in?: number; scope?: string }
export interface Account { id: string; name: string; avatar?: string }
export interface PublishArgs {
  accessToken: string; title: string; description: string; tags: string[];
  fileUrl: string; fileSize: number | null; mime: string | null;
}
export interface Provider {
  id: string; label: string;
  status: "available" | "planned";
  note: string;
  authUrl: string; tokenUrl: string; scopes: string[]; extraAuth?: Record<string, string>;
  clientId(): string | undefined; clientSecret(): string | undefined;
  fetchAccount?(token: string): Promise<Account>;
  refresh?(refreshToken: string): Promise<TokenSet>;
  revoke?(token: string): Promise<void>;
  publish?(a: PublishArgs): Promise<{ externalId: string; url?: string }>;
}

const clean = (s: string) => s.replace(/[<>]/g, "");

const youtube: Provider = {
  id: "youtube", label: "YouTube", status: "available",
  note: "Uploads from API projects that haven’t passed Google’s audit are forced to private. Set YOUTUBE_PRIVACY after your audit.",
  authUrl: "https://accounts.google.com/o/oauth2/v2/auth",
  tokenUrl: "https://oauth2.googleapis.com/token",
  scopes: ["https://www.googleapis.com/auth/youtube.upload", "https://www.googleapis.com/auth/youtube.readonly"],
  extraAuth: { access_type: "offline", prompt: "consent", include_granted_scopes: "true" },
  clientId: () => Deno.env.get("GOOGLE_CLIENT_ID"),
  clientSecret: () => Deno.env.get("GOOGLE_CLIENT_SECRET"),
  async fetchAccount(token) {
    const r = await fetch("https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true", { headers: { Authorization: `Bearer ${token}` } });
    if (!r.ok) throw new Error(`YouTube channel lookup failed (${r.status})`);
    const ch = (await r.json()).items?.[0];
    if (!ch) throw new Error("This Google account has no YouTube channel.");
    return { id: ch.id, name: ch.snippet.title, avatar: ch.snippet.thumbnails?.default?.url };
  },
  async refresh(rt) {
    const r = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: youtube.clientId()!, client_secret: youtube.clientSecret()!, refresh_token: rt, grant_type: "refresh_token" }),
    });
    const j = await r.json();
    if (!j.access_token) throw new Error("Google rejected the saved connection. Reconnect YouTube in Settings.");
    return j;
  },
  async revoke(token) {
    await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(token)}`, { method: "POST" });
  },
  async publish(a) {
    const init = await fetch("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${a.accessToken}`, "Content-Type": "application/json; charset=UTF-8",
        ...(a.fileSize ? { "X-Upload-Content-Length": String(a.fileSize) } : {}),
        "X-Upload-Content-Type": a.mime ?? "video/*",
      },
      body: JSON.stringify({
        snippet: { title: clean(a.title).slice(0, 100), description: clean(a.description).slice(0, 5000), tags: a.tags.slice(0, 30), categoryId: "22" },
        status: { privacyStatus: Deno.env.get("YOUTUBE_PRIVACY") ?? "private", selfDeclaredMadeForKids: false },
      }),
    });
    if (!init.ok) throw new Error(`YouTube refused the upload (${init.status}): ${(await init.text()).slice(0, 200)}`);
    const location = init.headers.get("location");
    if (!location) throw new Error("YouTube did not return an upload address.");
    const src = await fetch(a.fileUrl);
    if (!src.ok || !src.body) throw new Error("Couldn’t read the video from storage.");
    const len = src.headers.get("content-length");
    const put = await fetch(location, { method: "PUT", headers: { ...(len ? { "Content-Length": len } : {}), "Content-Type": a.mime ?? "video/*" }, body: src.body });
    if (!put.ok) throw new Error(`YouTube upload failed (${put.status}): ${(await put.text()).slice(0, 200)}`);
    const v = await put.json();
    return { externalId: v.id, url: `https://www.youtube.com/watch?v=${v.id}` };
  },
};

const planned = (id: string, label: string, note: string): Provider => ({
  id, label, status: "planned", note, authUrl: "", tokenUrl: "", scopes: [], clientId: () => undefined, clientSecret: () => undefined,
});

export const PROVIDERS: Record<string, Provider> = {
  youtube,
  instagram: planned("instagram", "Instagram", "Needs Meta app review and an Instagram professional account. No adapter is built yet."),
  facebook: planned("facebook", "Facebook", "Needs Meta app review and a Facebook Page. No adapter is built yet."),
  tiktok: planned("tiktok", "TikTok", "Needs TikTok Content Posting API approval. No adapter is built yet."),
};

export const redirectUri = () => `${Deno.env.get("SUPABASE_URL")}/functions/v1/oauth-callback`;
