import { callFunction, errMsg, getClient } from "@/lib/supabase";
import type { PlatformKey } from "@/types";

export interface Snapshot { platform: PlatformKey; captured_on: string; subscribers: number | null; views: number | null; videos: number | null }
export interface VideoStat {
  job_id: string; platform: PlatformKey; views: number; likes: number; comments: number;
  publishing_jobs: { external_url: string | null; videos: { title: string; cover_path: string | null } | null } | null;
}

export const analyticsService = {
  async snapshots(workspaceId: string, from: string, to?: string): Promise<Snapshot[]> {
    let q = getClient().from("analytics_snapshots").select("platform, captured_on, subscribers, views, videos").eq("workspace_id", workspaceId).gte("captured_on", from).order("captured_on");
    if (to) q = q.lte("captured_on", to);
    const { data, error } = await q;
    if (error) throw new Error(errMsg(error));
    return data as Snapshot[];
  },
  async videoStats(workspaceId: string): Promise<VideoStat[]> {
    const { data, error } = await getClient().from("video_stats")
      .select("job_id, platform, views, likes, comments, publishing_jobs(external_url, videos(title, cover_path))")
      .eq("workspace_id", workspaceId).order("views", { ascending: false }).limit(50);
    if (error) throw new Error(errMsg(error));
    return data as unknown as VideoStat[];
  },
  sync: (workspaceId: string) => callFunction<{ synced: boolean; reason?: string }>("sync-analytics", { workspaceId }),
};
