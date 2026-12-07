import { admin, audit, fail, HttpError, isUuid, requireRole, requireUser } from "../_shared/auth.ts";
import { cors, json } from "../_shared/cors.ts";
import { decrypt } from "../_shared/crypto.ts";
import { PROVIDERS } from "../_shared/providers.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  try {
    const user = await requireUser(req);
    const { accountId } = await req.json();
    if (!isUuid(accountId)) throw new HttpError(400, "Invalid request.");
    const db = admin();
    const { data: acc } = await db.from("social_accounts").select("id, workspace_id, platform, via").eq("id", accountId).maybeSingle();
    if (!acc) throw new HttpError(404, "Account not found.");
    await requireRole(db, user.id, acc.workspace_id, ["owner", "admin"]);

    // Best effort: revoke at the provider so the token is dead even if our copy leaks.
    try {
      const { data: tok } = await db.from("social_tokens").select("refresh_token_enc, access_token_enc").eq("account_id", acc.id).maybeSingle();
      const p = PROVIDERS[acc.platform];
      if (acc.via !== "publer" && tok && p?.revoke) await p.revoke(await decrypt(tok.refresh_token_enc ?? tok.access_token_enc));
    } catch (e) { console.error("revoke failed", e); }

    await db.from("publishing_jobs").update({ status: "cancelled", last_error: "Account disconnected." }).eq("account_id", acc.id).eq("status", "queued");
    const { error } = await db.from("social_accounts").delete().eq("id", acc.id);
    if (error) throw error;
    await audit(db, acc.workspace_id, user.id, "social.disconnected", { platform: acc.platform });
    return json({ ok: true });
  } catch (e) { return fail(e); }
});
