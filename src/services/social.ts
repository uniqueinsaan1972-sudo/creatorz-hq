import { callFunction, errMsg, getClient } from "@/lib/supabase";
import type { PlatformKey, SocialAccount } from "@/types";

export const socialService = {
  async list(workspaceId: string): Promise<SocialAccount[]> {
    const { data, error } = await getClient().from("social_accounts").select("id, platform, display_name, avatar_url, last_synced_at, via").eq("workspace_id", workspaceId);
    if (error) throw new Error(errMsg(error));
    return data as SocialAccount[];
  },
  async connect(workspaceId: string, platform: PlatformKey): Promise<void> {
    const { url } = await callFunction<{ url: string }>("oauth-start", { workspaceId, platform });
    window.location.href = url;
  },
  async disconnect(accountId: string): Promise<void> {
    await callFunction("disconnect-account", { accountId });
  },
  async publerConnect(workspaceId: string, apiKey: string, publerWorkspaceId?: string) {
    return callFunction<{ ok?: boolean; needWorkspace?: boolean; workspaces?: { id: string; name: string }[]; connected?: { platform: string; name: string }[]; skipped?: string[] }>(
      "publer-connect", { action: "connect", workspaceId, apiKey, publerWorkspaceId });
  },
  async publerDisconnect(workspaceId: string): Promise<void> {
    await callFunction("publer-connect", { action: "disconnect", workspaceId });
  },
};
