import { callFunction, errMsg, getClient } from "@/lib/supabase";
import type { PlatformKey, PublishJob } from "@/types";

export const publishingService = {
  async list(workspaceId: string): Promise<PublishJob[]> {
    const { data, error } = await getClient().from("publishing_jobs")
      .select("id, video_id, platform, scheduled_for, status, attempts, last_error, external_url, finished_at, videos(title)")
      .eq("workspace_id", workspaceId).order("scheduled_for", { ascending: false }).limit(200);
    if (error) throw new Error(errMsg(error));
    return data as unknown as PublishJob[];
  },
  schedule: (a: { workspaceId: string; videoId: string; platforms: PlatformKey[]; scheduledFor?: string }) =>
    callFunction("publishing-actions", { action: "schedule", ...a }),
  act: (action: "retry" | "cancel", jobId: string) => callFunction("publishing-actions", { action, jobId }),
  reschedule: (jobId: string, scheduledFor: string) => callFunction("publishing-actions", { action: "reschedule", jobId, scheduledFor }),
};
