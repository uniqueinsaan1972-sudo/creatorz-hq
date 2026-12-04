import { useState } from "react";
import { Activity, Eye, Heart, MessageCircle, RefreshCw, TrendingUp, Users, Film } from "lucide-react";
import PageHeader from "@/components/layout/PageHeader";
import ChartPanel from "@/components/dashboard/ChartPanel";
import DateRangeFilter, { defaultRange, type RangeValue } from "@/components/dashboard/DateRangeFilter";
import { AnalyticsCard, PlatformSelector, VideoCard } from "@/components/glass/domain";
import { GlassCard } from "@/components/glass/primitives";
import { EmptyState, Notice } from "@/components/ui/feedback";
import { useToast } from "@/components/ui/toast";
import { useSyncAnalytics } from "@/hooks/use-analytics";
import { useAnalyticsSummary } from "@/hooks/use-summary";
import { useSocialAccounts } from "@/hooks/use-social";
import { errMsg } from "@/lib/supabase";
import { compact } from "@/lib/utils";
import { PLATFORMS, type PlatformKey } from "@/types";

export default function Analytics() {
  const [platform, setPlatform] = useState<PlatformKey | "all">("all");
  const [range, setRange] = useState<RangeValue>(defaultRange);
  const [metric, setMetric] = useState<"views" | "subscribers">("views");
  const { snaps, m } = useAnalyticsSummary(platform, range, metric);
  const { data: accounts } = useSocialAccounts();
  const sync = useSyncAnalytics();
  const toast = useToast();
  const connected = new Set(accounts?.map((a) => a.platform));
  const youtube = connected.has("youtube");
  const unsupported = platform !== "all" && platform !== "youtube";
  const v = (n: number | null, f: (n: number) => string = compact) => (n == null ? "—" : f(n));
  const maxViews = Math.max(1, ...m.byPlatform.map((b) => b.views ?? 0));

  const doSync = async () => {
    try { const r = await sync.mutateAsync(); toast(r.synced ? "Analytics updated" : r.reason ?? "Nothing to sync", r.synced ? "success" : "info"); }
    catch (e) { toast(errMsg(e), "error"); }
  };

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Analytics" description="Real numbers from connected platforms. Missing data shows as “—”, never an estimate."
        actions={youtube ? <button type="button" onClick={doSync} disabled={sync.isPending} className="glass inline-flex h-10 items-center gap-2 rounded-full px-4 text-[13px] font-medium disabled:opacity-50"><RefreshCw className={`h-4 w-4 ${sync.isPending ? "animate-spin" : ""}`} />Sync now</button> : undefined} />
      {!youtube && <div className="mb-4"><Notice>Connect YouTube in Settings to start collecting analytics. Instagram, TikTok and Facebook sync isn’t built yet.</Notice></div>}
      <PlatformSelector value={platform} onChange={setPlatform} connected={connected} />
      <div className="no-scrollbar -mx-4 mt-3 overflow-x-auto px-4 sm:mx-0 sm:px-0"><DateRangeFilter value={range} onChange={setRange} /></div>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <AnalyticsCard label="Views" value={v(m.views)} icon={Eye} loading={snaps.isLoading} />
        <AnalyticsCard label={platform === "youtube" || platform === "all" ? "Subscribers" : "Followers"} value={v(m.subs)} icon={Users} loading={snaps.isLoading} />
        <AnalyticsCard label="Growth" value={m.growth == null ? "—" : `${m.growth > 0 ? "+" : ""}${compact(m.growth)}`} icon={TrendingUp} note="Needs 2+ syncs in range" />
        <AnalyticsCard label="Likes" value={m.vs.length ? compact(m.likes) : "—"} icon={Heart} note="Videos published here" />
        <AnalyticsCard label="Comments" value={m.vs.length ? compact(m.comments) : "—"} icon={MessageCircle} note="Videos published here" />
        <AnalyticsCard label="Engagement" value={v(m.engagement, (n) => `${n.toFixed(1)}%`)} icon={Activity} note="(likes + comments) / views" />
      </div>
      <p className="mt-2 px-1 text-[11.5px] text-muted">Shares aren’t reported by the YouTube API, so they aren’t shown. {unsupported && `Sync isn’t available for ${PLATFORMS[platform as PlatformKey].label} yet.`}</p>

      <div className="mt-4 flex gap-2">
        {(["views", "subscribers"] as const).map((k) => <button key={k} type="button" aria-pressed={metric === k} onClick={() => setMetric(k)} className={`h-8 rounded-full px-3.5 text-[12.5px] font-medium ${metric === k ? "glass-dark text-white" : "glass"}`}>{k === "views" ? "Views" : "Subscribers"}</button>)}
      </div>
      <div className="mt-2"><ChartPanel title={metric === "views" ? "Views over time" : "Subscribers over time"} data={m.chart} emptyText="Sync on two different days to draw a trend." /></div>

      {platform === "all" && (
        <GlassCard className="mt-4 p-4">
          <h2 className="text-[15px] font-semibold">Platform comparison</h2>
          {m.byPlatform.length < 2 ? <p className="mt-2 text-[13px] text-muted">Connect and sync two or more platforms to compare them. Only YouTube can sync today.</p> : (
            <ul className="mt-3 space-y-3">{m.byPlatform.map((b) => (
              <li key={b.platform}><div className="flex justify-between text-[13px]"><span className="font-medium">{PLATFORMS[b.platform].label}</span><span className="text-muted">{v(b.views)} views</span></div>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-line"><div className="h-full bg-brand" style={{ width: `${((b.views ?? 0) / maxViews) * 100}%` }} /></div></li>
            ))}</ul>
          )}
        </GlassCard>
      )}

      <h2 className="mb-2 mt-6 px-1 text-[15px] font-semibold">Best-performing content</h2>
      <GlassCard className="p-2">
        {m.vs.length === 0 ? <EmptyState icon={Film} title="No video data" description="Per-video stats appear for videos published through Creator HQ after a sync." /> : m.vs.slice(0, 10).map((s, i) => (
          <VideoCard key={s.job_id} rank={i + 1} title={s.publishing_jobs?.videos?.title ?? "Video"} coverPath={s.publishing_jobs?.videos?.cover_path}
            subtitle={`${PLATFORMS[s.platform].label} · ${compact(s.likes)} likes · ${compact(s.comments)} comments`} right={<span className="shrink-0 pr-1 text-[13px] font-semibold">{compact(s.views)}</span>} />
        ))}
      </GlassCard>
    </div>
  );
}
