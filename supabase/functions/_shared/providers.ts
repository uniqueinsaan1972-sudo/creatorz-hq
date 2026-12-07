// Integration abstraction. To add a platform: add a Provider here (and a publish adapter once the
// platform has approved you for it). Nothing else in the app needs to change.
export interface TokenSet { access_token: string; refresh_token?: string; expires_in?: number; scope?: string }
export interface Account { id: string; name: string; avatar?: string }
export interface PublishArgs {
  accessToken: string; title: string; description: string; tags: string[];
  fileUrl: string; fileSize: number | null; mime: string | null;
  externalId?: string; // the connected account's id on the platform (Facebook Page id, Instagram user id)
}
export interface ConnectedAccount {
  platform: string; externalId: string; name: string; avatar?: string; accessToken: string; expiresIn?: number | null;
}
export interface Provider {
  id: string; label: string;
  status: "available" | "planned";
  note: string;
  authUrl: string; tokenUrl: string; scopes: string[]; extraAuth?: Record<string, string>; scopeSep?: string;
  // Providers whose login yields several accounts (Meta: Facebook Page + linked Instagram) implement this
  // instead of the generic token exchange + fetchAccount.
  connect?(code: string, redirect: string): Promise<ConnectedAccount[]>;
  // When this returns params, they are sent INSTEAD of `scope` (Facebook Login for Business uses a config_id).
  authParams?(): Record<string, string> | null;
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


// ---------- Meta (Facebook Pages + Instagram) ----------
// Free route: a Meta app in Development mode works for people with a role on the app (admin/developer/tester),
// with no app review. Facebook Page + Instagram Professional account linked to that Page.
const GV = () => Deno.env.get("META_GRAPH_VERSION") ?? "v24.0";
const G = () => `https://graph.facebook.com/${GV()}`;
const metaErr = async (r: Response, what: string) => {
  let m = "";
  try { m = (await r.json())?.error?.message ?? ""; } catch { /* ignore */ }
  return new Error(`${what} failed (${r.status})${m ? `: ${m}` : ""}`.slice(0, 400));
};

async function metaConnect(code: string, redirect: string): Promise<ConnectedAccount[]> {
  const id = Deno.env.get("META_APP_ID")!, secret = Deno.env.get("META_APP_SECRET")!;
  const t1 = await fetch(`${G()}/oauth/access_token?${new URLSearchParams({ client_id: id, client_secret: secret, redirect_uri: redirect, code })}`);
  if (!t1.ok) throw await metaErr(t1, "Meta token exchange");
  const short = (await t1.json()).access_token;
  // Long-lived user token, so the Page tokens below do not expire.
  const t2 = await fetch(`${G()}/oauth/access_token?${new URLSearchParams({ grant_type: "fb_exchange_token", client_id: id, client_secret: secret, fb_exchange_token: short })}`);
  if (!t2.ok) throw await metaErr(t2, "Meta long-lived token exchange");
  const long = (await t2.json()).access_token;
  const pr = await fetch(`${G()}/me/accounts?${new URLSearchParams({ fields: "id,name,access_token,picture{url},instagram_business_account{id,username,profile_picture_url}", limit: "50", access_token: long })}`);
  if (!pr.ok) throw await metaErr(pr, "Listing your Facebook Pages");
  const pages: any[] = (await pr.json()).data ?? [];
  if (!pages.length) throw new Error("No Facebook Page found. Create a Page (or get a role on one) and approve it in the Meta login screen.");
  const page = pages.find((p) => p.instagram_business_account) ?? pages[0];
  const out: ConnectedAccount[] = [{ platform: "facebook", externalId: page.id, name: page.name, avatar: page.picture?.data?.url, accessToken: page.access_token }];
  const ig = page.instagram_business_account;
  if (ig) out.push({ platform: "instagram", externalId: ig.id, name: ig.username ?? "Instagram", avatar: ig.profile_picture_url, accessToken: page.access_token });
  return out;
}

const metaBase = {
  authUrl: `https://www.facebook.com/v24.0/dialog/oauth`, tokenUrl: "", scopeSep: ",",
  scopes: ["pages_show_list", "pages_read_engagement", "pages_manage_posts", "instagram_basic", "instagram_content_publish", "business_management"],
  clientId: () => Deno.env.get("META_APP_ID"), clientSecret: () => Deno.env.get("META_APP_SECRET"),
  connect: metaConnect,
  authParams: () => {
    const c = Deno.env.get("META_CONFIG_ID");
    return c ? { config_id: c, override_default_response_type: "true" } : null;
  },
};

const facebook: Provider = {
  ...metaBase, id: "facebook", label: "Facebook", status: "available",
  note: "Posts to your Facebook Page. Works for people with a role on your Meta app while it is in Development mode.",
  async publish(a) {
    if (!a.externalId) throw new Error("Reconnect Facebook in Settings.");
    const r = await fetch(`https://graph-video.facebook.com/${GV()}/${a.externalId}/videos`, {
      method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ file_url: a.fileUrl, title: a.title.slice(0, 255), description: a.description.slice(0, 5000), access_token: a.accessToken }),
    });
    if (!r.ok) throw await metaErr(r, "Facebook video upload");
    const id = (await r.json()).id;
    return { externalId: String(id), url: `https://www.facebook.com/watch/?v=${id}` };
  },
};

const instagram: Provider = {
  ...metaBase, id: "instagram", label: "Instagram", status: "available",
  note: "Posts Reels to your Instagram Professional account (must be linked to your Facebook Page).",
  async publish(a) {
    if (!a.externalId) throw new Error("Reconnect Instagram in Settings.");
    const c = await fetch(`${G()}/${a.externalId}/media`, {
      method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ media_type: "REELS", video_url: a.fileUrl, caption: a.description.slice(0, 2200), access_token: a.accessToken }),
    });
    if (!c.ok) throw await metaErr(c, "Instagram upload");
    const container = (await c.json()).id;
    // Wait for Instagram to finish processing the video (nothing is public until media_publish).
    const end = Date.now() + 100_000;
    for (;;) {
      await new Promise((r) => setTimeout(r, 4000));
      const s = await fetch(`${G()}/${container}?${new URLSearchParams({ fields: "status_code,status", access_token: a.accessToken })}`);
      if (!s.ok) throw await metaErr(s, "Instagram status check");
      const j = await s.json();
      if (j.status_code === "FINISHED") break;
      if (j.status_code === "ERROR" || j.status_code === "EXPIRED") throw new Error(`Instagram couldn’t process the video: ${j.status ?? j.status_code}`);
      if (Date.now() > end) throw new Error("Instagram is still processing the video. Nothing was posted. Retry in a few minutes.");
    }
    const p = await fetch(`${G()}/${a.externalId}/media_publish`, {
      method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ creation_id: container, access_token: a.accessToken }),
    });
    if (!p.ok) throw await metaErr(p, "Instagram publish");
    const mediaId = (await p.json()).id;
    let url: string | undefined;
    try { const pl = await fetch(`${G()}/${mediaId}?${new URLSearchParams({ fields: "permalink", access_token: a.accessToken })}`); url = (await pl.json()).permalink; } catch { /* optional */ }
    return { externalId: String(mediaId), url };
  },
};

const planned = (id: string, label: string, note: string): Provider => ({
  id, label, status: "planned", note, authUrl: "", tokenUrl: "", scopes: [], clientId: () => undefined, clientSecret: () => undefined,
});

export const PROVIDERS: Record<string, Provider> = {
  youtube,
  instagram,
  facebook,
  tiktok: planned("tiktok", "TikTok", "Needs TikTok Content Posting API approval. No adapter is built yet."),
};

export const redirectUri = () => `${Deno.env.get("SUPABASE_URL")}/functions/v1/oauth-callback`;
