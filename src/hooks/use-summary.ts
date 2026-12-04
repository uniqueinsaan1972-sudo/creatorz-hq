import { useMemo } from "react";
import type { RangeValue } from "@/components/dashboard/DateRangeFilter";
import { rangeDates } from "@/lib/range";
import type { Snapshot } from "@/services/analytics";
import type { PlatformKey } from "@/types";
import { useSnapshots, useVideoStats } from "./use-analytics";

// One place that turns real snapshots + per-video stats into the numbers shown on Home and Analytics.
// Anything we have no data for stays null so the UI shows "—" instead of a guess.
export function useAnalyticsSummary(platform: PlatformKey | "all", range: RangeValue, metric: "views" | "subscribers") {
  const { from, to } = rangeDates(range);
  const snaps = useSnapshots(from, to);
  const stats = useVideoStats();

  const m = useMemo(() => {
    const pick = (p: PlatformKey) => platform === "all" || platform === p;
    const by = new Map<PlatformKey, Snapshot[]>();
    for (const s of snaps.data ?? []) if (pick(s.platform)) by.set(s.platform, [...(by.get(s.platform) ?? []), s]);
    let subs: number | null = null, views: number | null = null, growth: number | null = null;
    const series = new Map<string, number>();
    const byPlatform: { platform: PlatformKey; views: number | null; subs: number | null }[] = [];
    for (const [p, arr] of by) {
      const last = arr[arr.length - 1], first = arr[0];
      if (last.subscribers != null) subs = (subs ?? 0) + last.subscribers;
      if (last.views != null) views = (views ?? 0) + last.views;
      if (arr.length > 1 && last.subscribers != null && first.subscribers != null) growth = (growth ?? 0) + (last.subscribers - first.subscribers);
      byPlatform.push({ platform: p, views: last.views, subs: last.subscribers });
      for (const s of arr) { const v = metric === "views" ? s.views : s.subscribers; if (v != null) series.set(s.captured_on, (series.get(s.captured_on) ?? 0) + v); }
    }
    const chart = [...series.entries()].sort().map(([d, value]) => ({ label: d.slice(5), value }));
    const vs = (stats.data ?? []).filter((s) => pick(s.platform));
    const vTotal = vs.reduce((a, s) => a + s.views, 0);
    const likes = vs.reduce((a, s) => a + s.likes, 0), comments = vs.reduce((a, s) => a + s.comments, 0);
    return { subs, views, growth, chart, vs, likes, comments, byPlatform, engagement: vTotal > 0 ? ((likes + comments) / vTotal) * 100 : null };
  }, [snaps.data, stats.data, platform, metric]);

  return { snaps, stats, m };
}
