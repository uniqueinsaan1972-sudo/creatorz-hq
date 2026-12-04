import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { decrypt, encrypt } from "./crypto.ts";
import { PROVIDERS } from "./providers.ts";

// Returns a valid access token for a connected account, refreshing it when it is about to expire.
export async function accessTokenFor(db: SupabaseClient, accountId: string, platform: string): Promise<string> {
  const p = PROVIDERS[platform];
  const { data: tok } = await db.from("social_tokens").select("*").eq("account_id", accountId).maybeSingle();
  if (!tok) throw new Error("No saved connection. Reconnect the account in Settings.");
  let access = await decrypt(tok.access_token_enc);
  if (tok.expires_at && new Date(tok.expires_at).getTime() < Date.now() + 120_000) {
    if (!tok.refresh_token_enc || !p?.refresh) throw new Error("The connection expired. Reconnect the account in Settings.");
    const t = await p.refresh(await decrypt(tok.refresh_token_enc));
    access = t.access_token;
    await db.from("social_tokens").update({
      access_token_enc: await encrypt(access), expires_at: new Date(Date.now() + (t.expires_in ?? 3600) * 1000).toISOString(), updated_at: new Date().toISOString(),
    }).eq("account_id", accountId);
  }
  return access;
}
