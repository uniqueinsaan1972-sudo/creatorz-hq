import { admin, audit, fail, HttpError, isUuid, requireRole, requireUser } from "../_shared/auth.ts";
import { cors, json } from "../_shared/cors.ts";
import { encrypt } from "../_shared/crypto.ts";
import { listAccounts, listWorkspaces } from "../_shared/publer.ts";

const OURS = ["youtube", "instagram", "tiktok", "facebook"];

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  try {
    const user = await requireUser(req);
    const body = await req.json();
    const { workspaceId } = body;
    if (!isUuid(workspaceId)) throw new HttpError(400, "Invalid request.");
    const db = admin();
    await requireRole(db, user.id, workspaceId, ["owner", "admin"]);

    if (body.action === "disconnect") {
      await db.from("publishing_jobs").update({ status: "cancelled", last_error: "Publer disconnected." })
        .eq("workspace_id", workspaceId).eq("status", "queued")
        .in("account_id", ((await db.from("social_accounts").select("id").eq("workspace_id", workspaceId).eq("via", "publer")).data ?? []).map((a) => a.id));
      await db.from("social_accounts").delete().eq("workspace_id", workspaceId).eq("via", "publer");
      await db.from("publer_connections").delete().eq("workspace_id", workspaceId);
      await audit(db, workspaceId, user.id, "publer.disconnected");
      return json({ ok: true });
    }

    // action: "connect" (default)
    const apiKey = String(body.apiKey ?? "").trim();
    if (apiKey.length < 8) throw new HttpError(400, "Paste your Publer API key.");
    const workspaces = await listWorkspaces(apiKey);
    if (!workspaces.length) throw new HttpError(400, "That Publer account has no workspaces.");
    let pw = workspaces[0];
    if (body.publerWorkspaceId) {
      const found = workspaces.find((w) => w.id === body.publerWorkspaceId);
      if (!found) throw new HttpError(400, "That Publer workspace wasn’t found.");
      pw = found;
    } else if (workspaces.length > 1) {
      return json({ needWorkspace: true, workspaces: workspaces.map((w) => ({ id: w.id, name: w.name })) });
    }

    const accounts = await listAccounts(apiKey, pw.id);
    // First account per platform (this app keeps one account per platform per workspace).
    const chosen = new Map<string, (typeof accounts)[number]>();
    for (const a of accounts) {
      const prov = String(a.provider ?? "").toLowerCase();
      if (OURS.includes(prov) && !chosen.has(prov)) chosen.set(prov, a);
    }
    if (!chosen.size) throw new HttpError(400, "No YouTube, Instagram, TikTok or Facebook accounts are connected in that Publer workspace. Connect them in Publer first.");

    const { error: ce } = await db.from("publer_connections").upsert({
      workspace_id: workspaceId, api_key_enc: await encrypt(apiKey), publer_workspace_id: pw.id,
      publer_workspace_name: pw.name ?? null, connected_by: user.id, updated_at: new Date().toISOString(),
    });
    if (ce) throw ce;

    // Refresh the Publer-routed accounts. A directly connected account (YouTube OAuth) is left alone.
    await db.from("social_accounts").delete().eq("workspace_id", workspaceId).eq("via", "publer");
    const { data: existing } = await db.from("social_accounts").select("platform").eq("workspace_id", workspaceId);
    const taken = new Set((existing ?? []).map((e) => e.platform));
    const rows = [...chosen.entries()].filter(([p]) => !taken.has(p)).map(([platform, a]) => ({
      workspace_id: workspaceId, platform, external_id: String(a.id), display_name: a.name || platform,
      avatar_url: a.picture ?? null, connected_by: user.id, via: "publer", last_synced_at: new Date().toISOString(),
    }));
    if (rows.length) { const { error } = await db.from("social_accounts").insert(rows); if (error) throw error; }
    await audit(db, workspaceId, user.id, "publer.connected", { platforms: rows.map((r) => r.platform) });
    return json({ ok: true, connected: rows.map((r) => ({ platform: r.platform, name: r.display_name })), skipped: [...chosen.keys()].filter((p) => taken.has(p)) });
  } catch (e) { return fail(e); }
});
