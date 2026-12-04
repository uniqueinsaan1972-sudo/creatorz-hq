import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const rawUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim();
const anon = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();

// Catches the common .env mistakes before they turn into a confusing "Failed to fetch".
function validate(): { url: string; error: string } {
  if (!rawUrl || !anon) return { url: "", error: "missing" };
  let u: URL;
  try { u = new URL(rawUrl); } catch { return { url: "", error: "VITE_SUPABASE_URL isn’t a valid URL." }; }
  if (u.hostname === "supabase.com" || u.hostname.endsWith(".supabase.com") || u.pathname.includes("/dashboard")) {
    return { url: "", error: "VITE_SUPABASE_URL points to the Supabase dashboard page. Use the API URL from Project Settings > API, for example https://your-project-ref.supabase.co" };
  }
  if (anon.startsWith("sb_secret_")) return { url: "", error: "VITE_SUPABASE_ANON_KEY holds a secret key. Never put secret keys in the browser. Use the anon (publishable) key." };
  const part = anon.split(".")[1];
  if (part) {
    try {
      const payload = JSON.parse(atob(part.replace(/-/g, "+").replace(/_/g, "/")));
      if (payload.role === "service_role") return { url: "", error: "VITE_SUPABASE_ANON_KEY holds the service_role key. Never put it in the browser. Use the anon key." };
    } catch { /* not a JWT-style key; fine */ }
  }
  return { url: u.origin, error: "" };
}

const checked = validate();
export const supabaseConfigError = checked.error;
export const supabaseConfigured = checked.error === "";
export const supabaseUrl = checked.url;
export const supabaseAnonKey = anon ?? "";
export const supabase: SupabaseClient | null = supabaseConfigured ? createClient(checked.url, anon!) : null;

export function getClient(): SupabaseClient {
  if (!supabase) throw new Error("Supabase isn’t configured. Add your project URL and anon key to .env.");
  return supabase;
}

export const errMsg = (e: unknown, fallback = "Something went wrong. Try again.") =>
  e instanceof Error ? e.message : typeof e === "object" && e && "message" in e ? String((e as { message: unknown }).message) : fallback;

export function friendlyAuthError(e: unknown): string {
  const m = errMsg(e, "").toLowerCase();
  if (m.includes("failed to fetch") || m.includes("networkerror")) return "Can’t reach Supabase. Check VITE_SUPABASE_URL in .env (it should end in .supabase.co) and your internet connection.";
  if (m.includes("invalid login")) return "Email or password is incorrect.";
  if (m.includes("email not confirmed")) return "Confirm your email first. Check your inbox, or resend the link below.";
  if (m.includes("already registered") || m.includes("already been registered")) return "An account with this email already exists. Try signing in.";
  if (m.includes("rate limit") || m.includes("too many") || m.includes("security purposes")) return "Too many attempts. Wait a minute and try again.";
  if (m.includes("same password") || m.includes("different from the old")) return "Choose a password you haven’t used before.";
  if (m.includes("reauth") || m.includes("recently")) return "For security, sign in again and then retry.";
  if (m.includes("weak") || m.includes("password should")) return "Choose a stronger password (at least 8 characters).";
  return errMsg(e, "Something went wrong. Try again.");
}

// Calls an Edge Function and surfaces the server’s own error message.
export async function callFunction<T>(name: string, body: Record<string, unknown>): Promise<T> {
  const { data, error } = await getClient().functions.invoke(name, { body });
  if (error) {
    let msg = "The request failed. Try again.";
    const res = (error as { context?: Response }).context;
    try { const j = await res?.json(); if (j?.error) msg = j.error; } catch { /* keep default */ }
    throw new Error(msg);
  }
  return data as T;
}
