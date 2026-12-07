import { admin, fail, HttpError, isUuid, requireRole, requireUser } from "../_shared/auth.ts";
import { cors, json } from "../_shared/cors.ts";
import { PROVIDERS, redirectUri } from "../_shared/providers.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  try {
    const user = await requireUser(req);
    const { workspaceId, platform } = await req.json();
    const p = PROVIDERS[String(platform)];
    if (!p || !isUuid(workspaceId)) throw new HttpError(400, "Invalid request.");
    if (p.status !== "available") throw new HttpError(400, `${p.label} isn’t available yet. ${p.note}`);
    if (!p.clientId() || !p.clientSecret()) throw new HttpError(400, `${p.label} isn’t configured on the server. Add its client ID and secret as function secrets.`);

    const db = admin();
    await requireRole(db, user.id, workspaceId, ["owner", "admin"]);
    const state = crypto.randomUUID() + crypto.randomUUID();
    const { error } = await db.from("oauth_states").insert({
      state, workspace_id: workspaceId, user_id: user.id, platform, expires_at: new Date(Date.now() + 10 * 60_000).toISOString(),
    });
    if (error) throw error;

    const params = new URLSearchParams({
      client_id: p.clientId()!, redirect_uri: redirectUri(), response_type: "code", state, ...p.extraAuth,
      ...(p.authParams?.() ?? { scope: p.scopes.join(p.scopeSep ?? " ") }),
    });
    return json({ url: `${p.authUrl}?${params}` });
  } catch (e) { return fail(e); }
});
