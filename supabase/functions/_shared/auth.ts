import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";
import { json } from "./cors.ts";

export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

// Service-role client: bypasses RLS. Only use after checking the caller's role yourself.
export const admin = (): SupabaseClient =>
  createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

export async function requireUser(req: Request) {
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) throw new HttpError(401, "Please sign in.");
  const { data, error } = await admin().auth.getUser(token);
  if (error || !data.user) throw new HttpError(401, "Please sign in.");
  return data.user;
}

export async function requireRole(db: SupabaseClient, userId: string, workspaceId: string, roles: string[]) {
  const { data } = await db.from("workspace_members").select("role").eq("workspace_id", workspaceId).eq("user_id", userId).maybeSingle();
  if (!data || !roles.includes(data.role)) throw new HttpError(403, "Your role can’t do this.");
  return data.role as string;
}

export async function audit(db: SupabaseClient, workspaceId: string, actor: string | null, action: string, details: Record<string, unknown> = {}) {
  await db.from("audit_logs").insert({ workspace_id: workspaceId, actor, action, details });
}

export function fail(e: unknown) {
  if (e instanceof HttpError) return json({ error: e.message }, e.status);
  console.error(e);
  return json({ error: "Something went wrong on the server." }, 500);
}

export const isUuid = (s: unknown): s is string => typeof s === "string" && /^[0-9a-f-]{36}$/i.test(s);
