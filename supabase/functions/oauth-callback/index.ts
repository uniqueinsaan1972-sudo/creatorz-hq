import { admin, audit } from "../_shared/auth.ts";
import { encrypt } from "../_shared/crypto.ts";
import { PROVIDERS, redirectUri } from "../_shared/providers.ts";

const app = () => (Deno.env.get("APP_URL") ?? "").replace(/\/$/, "");
const back = (qs: string) => Response.redirect(`${app()}/settings?${qs}`, 302);

Deno.serve(async (req) => {
  if (!app()) return new Response("APP_URL is not configured.", { status: 500 });
  const url = new URL(req.url);
  const state = url.searchParams.get("state") ?? "";
  const code = url.searchParams.get("code");
  if (url.searchParams.get("error") || !code || !state) return back("connect_error=cancelled");

  const db = admin();
  try {
    // State is single-use: delete it first, then validate what we deleted.
    const { data: st } = await db.from("oauth_states").delete().eq("state", state).select().maybeSingle();
    if (!st || new Date(st.expires_at).getTime() < Date.now()) return back("connect_error=invalid_state");
    const p = PROVIDERS[st.platform];
    if (!p || p.status !== "available" || (!p.fetchAccount && !p.connect)) return back("connect_error=unsupported");

    if (p.connect) {
      // Meta: one login yields a Facebook Page and, if linked, its Instagram account.
      const accounts = await p.connect(code, redirectUri());
      for (const a of accounts) {
        const { data: row, error } = await db.from("social_accounts").upsert({
          workspace_id: st.workspace_id, platform: a.platform, external_id: a.externalId, display_name: a.name, avatar_url: a.avatar ?? null,
          connected_by: st.user_id, via: "direct", last_synced_at: new Date().toISOString(),
        }, { onConflict: "workspace_id,platform" }).select("id").single();
        if (error || !row) throw error;
        const { error: te } = await db.from("social_tokens").upsert({
          account_id: row.id, access_token_enc: await encrypt(a.accessToken), refresh_token_enc: null,
          expires_at: a.expiresIn ? new Date(Date.now() + a.expiresIn * 1000).toISOString() : null, scopes: null, updated_at: new Date().toISOString(),
        });
        if (te) throw te;
      }
      await audit(db, st.workspace_id, st.user_id, "social.connected", { platform: st.platform, accounts: accounts.map((a) => a.platform) });
      return back(`connected=${st.platform}`);
    }

    const tr = await fetch(p.tokenUrl, {
      method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: p.clientId()!, client_secret: p.clientSecret()!, code, grant_type: "authorization_code", redirect_uri: redirectUri() }),
    });
    const t = await tr.json();
    if (!t.access_token) { console.error("token exchange failed", tr.status); return back("connect_error=failed"); }

    const acct = await p.fetchAccount(t.access_token);
    const { data: row, error } = await db.from("social_accounts").upsert({
      workspace_id: st.workspace_id, platform: st.platform, external_id: acct.id, display_name: acct.name, avatar_url: acct.avatar ?? null,
      connected_by: st.user_id, last_synced_at: new Date().toISOString(),
    }, { onConflict: "workspace_id,platform" }).select("id").single();
    if (error || !row) throw error;

    const { error: te } = await db.from("social_tokens").upsert({
      account_id: row.id, access_token_enc: await encrypt(t.access_token),
      refresh_token_enc: t.refresh_token ? await encrypt(t.refresh_token) : null,
      expires_at: new Date(Date.now() + (t.expires_in ?? 3600) * 1000).toISOString(), scopes: t.scope ?? null, updated_at: new Date().toISOString(),
    });
    if (te) throw te;
    await audit(db, st.workspace_id, st.user_id, "social.connected", { platform: st.platform });
    return back(`connected=${st.platform}`);
  } catch (e) {
    console.error(e);
    // Show the reason in the app (first 160 chars, no secrets are ever in these messages).
    const msg = e instanceof Error ? e.message : typeof e === "object" && e && "message" in e ? String((e as { message: unknown }).message) : "";
    return back(`connect_error=failed&detail=${encodeURIComponent(msg.slice(0, 160))}`);
  }
});
