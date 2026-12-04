import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Activity, Bell, CalendarClock, Eye, Film, LogOut, RefreshCw, Settings as SettingsIcon, TrendingUp, Upload, User, Users } from "lucide-react";
import ChartPanel from "@/components/dashboard/ChartPanel";
import DateRangeFilter, { defaultRange, type RangeValue } from "@/components/dashboard/DateRangeFilter";
import IdeasPanel from "@/components/dashboard/IdeasPanel";
import { AnalyticsCard, PlatformSelector, VideoCard } from "@/components/glass/domain";
import { GlassButton, GlassCard, GlassDropdown, GlassHeader } from "@/components/glass/primitives";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/feedback";
import { menuItem } from "@/components/ui/overlay";
import { useToast } from "@/components/ui/toast";
import { useAuth } from "@/features/auth/AuthProvider";
import { useSyncAnalytics } from "@/hooks/use-analytics";
import { useAnalyticsSummary } from "@/hooks/use-summary";
import { useDrafts } from "@/hooks/use-drafts";
import { useJobs } from "@/hooks/use-publishing";
import { useSocialAccounts } from "@/hooks/use-social";
import { errMsg } from "@/lib/supabase";
import { compact } from "@/lib/utils";
import { PLATFORMS, PLATFORM_KEYS, STATUS_LABEL, type PlatformKey } from "@/types";

const section = "mb-2.5 mt-7 flex items-end justify-between px-1";

export default function Home() {
  const { user, profile, workspace, signOut } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const who = profile?.displayName || user?.email?.split("@")[0] || "there";
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  const [platform, setPlatform] = useState<PlatformKey | "all">("all");
  const [range, setRange] = useState<RangeValue>(defaultRange);
  const [metric, setMetric] = useState<"views" | "subscribers">("views");

  const { data: videos } = useDrafts();
  const { data: jobs } = useJobs();
  const { data: accounts } = useSocialAccounts();
  const sync = useSyncAnalytics();
  const connected = new Set(accounts?.map((a) => a.platform));
  const youtube = accounts?.find((a) => a.platform === "youtube");
  const pick = (p: PlatformKey) => platform === "all" || platform === p;

  const { snaps, m } = useAnalyticsSummary(platform, range, metric);

  const published = platform === "all" ? (videos ?? []).filter((v) => v.status === "published").length : (jobs ?? []).filter((j) => j.platform === platform && j.status === "published").length;
  const upcoming = (jobs ?? []).filter((j) => (j.status === "queued" || j.status === "processing") && pick(j.platform)).sort((a, b) => a.scheduled_for.localeCompare(b.scheduled_for)).slice(0, 3);
  const recent = (videos ?? []).filter((v) => platform === "all" || v.platforms.includes(platform)).slice(0, 4);
  const unsupported = platform !== "all" && platform !== "youtube";
  const val = (n: number | null, fmt: (n: number) => string = compact) => (n == null ? "—" : fmt(n));
  const subsLabel = platform === "youtube" || platform === "all" ? "Subscribers" : "Followers";

  const doSync = async () => {
    try { const r = await sync.mutateAsync(); toast(r.synced ? "Analytics updated" : r.reason ?? "Nothing to sync", r.synced ? "success" : "info"); }
    catch (e) { toast(errMsg(e), "error"); }
  };

  return (
    <div className="mx-auto max-w-3xl">
      <GlassHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5"><span className="grid h-8 w-8 place-items-center rounded-xl bg-brand text-sm font-semibold">C</span><span className="text-[15px] font-semibold tracking-tight">Creator HQ</span></div>
          <div className="flex items-center gap-1.5">
            <GlassDropdown width="w-72" trigger={({ toggle }) => <button type="button" aria-label="Notifications" onClick={toggle} className="grid h-10 w-10 place-items-center rounded-full bg-white/10 hover:bg-white/[0.15]"><Bell className="h-[18px] w-[18px]" /></button>}>
              {() => <div className="px-3 py-6 text-center"><Bell className="mx-auto h-5 w-5 text-muted" /><p className="mt-2 text-[13px] font-medium">No notifications</p><p className="mt-0.5 text-xs text-muted">Publishing results will appear here.</p></div>}
            </GlassDropdown>
            <GlassDropdown width="w-60" trigger={({ toggle }) => <button type="button" aria-label="Account menu" onClick={toggle} className="rounded-full ring-2 ring-white/20"><Avatar url={profile?.avatarUrl} name={who} className="h-10 w-10" /></button>}>
              {(close) => (
                <div>
                  <div className="px-2.5 py-2"><p className="truncate text-[13px] font-medium">{who}</p><p className="truncate text-xs text-muted">{user?.email}</p></div>
                  <Link to="/settings?tab=profile" onClick={close} className={menuItem}><User className="h-4 w-4 text-muted" />Profile</Link>
                  <Link to="/settings?tab=account" onClick={close} className={menuItem}><SettingsIcon className="h-4 w-4 text-muted" />Account settings</Link>
                  <button type="button" onClick={() => { close(); void signOut(); }} className={menuItem}><LogOut className="h-4 w-4 text-muted" />Sign out</button>
                </div>
              )}
            </GlassDropdown>
          </div>
        </div>
        <h1 className="mt-6 text-[26px] font-semibold leading-tight tracking-tight">{greeting},<br />{who.split(" ")[0]}</h1>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-[12.5px] text-white/70"><span className="rounded-full bg-white/10 px-3 py-1">{workspace?.name}</span></div>
        <GlassButton tone="green" size="lg" className="mt-5 w-full sm:w-auto" onClick={() => navigate("/upload")}><Upload className="h-4 w-4" />Upload video</GlassButton>
      </GlassHeader>

      <div className="mt-5"><PlatformSelector value={platform} onChange={setPlatform} connected={connected} /></div>
      <div className="no-scrollbar -mx-4 mt-3 overflow-x-auto px-4 sm:mx-0 sm:px-0"><DateRangeFilter value={range} onChange={setRange} /></div>

      <div className={section}><h2 className="text-[17px] font-semibold">Analytics</h2>
        {youtube && <button type="button" onClick={doSync} disabled={sync.isPending} className="inline-flex items-center gap-1.5 text-[13px] font-medium text-brand disabled:opacity-50"><RefreshCw className={`h-3.5 w-3.5 ${sync.isPending ? "animate-spin" : ""}`} />{sync.isPending ? "Syncing…" : "Sync now"}</button>}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <AnalyticsCard label="Total views" value={val(m.views)} icon={Eye} loading={snaps.isLoading} />
        <AnalyticsCard label={subsLabel} value={val(m.subs)} icon={Users} loading={snaps.isLoading} />
        <AnalyticsCard label="Engagement" value={val(m.engagement, (n) => `${n.toFixed(1)}%`)} note="Likes and comments per view, on videos published here" icon={Activity} />
        <AnalyticsCard label="Published" value={String(published)} icon={Film} />
        <div className="col-span-2"><AnalyticsCard label="Growth" value={m.growth == null ? "—" : `${m.growth > 0 ? "+" : ""}${compact(m.growth)}`} note={m.growth == null ? "Needs two syncs on different days inside the range" : `${subsLabel} gained across the selected dates`} icon={TrendingUp} /></div>
      </div>
      <p className="mt-2 px-1 text-[11.5px] text-muted">
        {unsupported ? `Analytics sync isn’t available for ${PLATFORMS[platform as PlatformKey].label} yet, so those numbers stay empty rather than guessed.`
          : !youtube ? "Connect YouTube in Settings to see real numbers. Nothing here is sample data."
          : "Totals come from your latest sync inside the selected dates."}
      </p>

      <div className="mt-3 flex gap-2">
        {(["views", "subscribers"] as const).map((k) => (
          <button key={k} type="button" aria-pressed={metric === k} onClick={() => setMetric(k)} className={`h-8 rounded-full px-3.5 text-[12.5px] font-medium transition ${metric === k ? "glass-dark text-white" : "glass"}`}>{k === "views" ? "Views" : subsLabel}</button>
        ))}
      </div>
      <div className="mt-2"><ChartPanel title={metric === "views" ? "Views over time" : `${subsLabel} over time`} data={m.chart} emptyText={unsupported ? "No data source for this platform yet." : "Sync analytics on two different days to draw a trend."} /></div>

      <div className={section}><h2 className="text-[17px] font-semibold">Top performing videos</h2></div>
      <GlassCard className="p-2">
        {m.vs.length === 0 ? (
          <EmptyState icon={Film} title="No performance data yet" description={unsupported ? "Per-video stats are only built for YouTube." : youtube ? "Publish a video through Creator HQ, then press Sync now." : "Connect YouTube to rank your videos."} />
        ) : m.vs.slice(0, 5).map((s, i) => (
          <VideoCard key={s.job_id} rank={i + 1} title={s.publishing_jobs?.videos?.title ?? "Video"} coverPath={s.publishing_jobs?.videos?.cover_path}
            subtitle={`${PLATFORMS[s.platform].label} · ${s.views > 0 ? (((s.likes + s.comments) / s.views) * 100).toFixed(1) : "0.0"}% engagement`}
            right={<span className="shrink-0 pr-1 text-[13px] font-semibold">{compact(s.views)}<span className="ml-0.5 text-[11px] font-normal text-muted"> views</span></span>} />
        ))}
      </GlassCard>

      <div className={section}><h2 className="text-[17px] font-semibold">Recommended for you</h2><Link to="/ideas" className="text-[13px] font-medium text-brand">All ideas</Link></div>
      <IdeasPanel limit={3} />

      <div className={section}><h2 className="text-[17px] font-semibold">Upcoming posts</h2><Link to="/publishing" className="text-[13px] font-medium text-brand">Manage</Link></div>
      <GlassCard className="p-2">
        {upcoming.length === 0 ? <EmptyState icon={CalendarClock} title="Nothing scheduled" description="Schedule a video from the Upload tab." /> : upcoming.map((j) => (
          <div key={j.id} className="flex items-center justify-between gap-3 rounded-2xl px-3 py-2.5"><div className="min-w-0"><p className="truncate text-[13.5px] font-medium">{j.videos?.title ?? "Video"}</p><p className="text-xs text-muted">{PLATFORMS[j.platform].label} · {new Date(j.scheduled_for).toLocaleString()}</p></div><Badge tone="blue">Queued</Badge></div>
        ))}
      </GlassCard>

      <div className={section}><h2 className="text-[17px] font-semibold">Recent uploads</h2><Link to="/library" className="text-[13px] font-medium text-brand">Library</Link></div>
      <GlassCard className="p-2">
        {recent.length === 0 ? <EmptyState icon={Film} title="No videos yet" description="Your uploads will appear here." /> : recent.map((v) => (
          <VideoCard key={v.id} title={v.title} coverPath={v.coverPath} subtitle={STATUS_LABEL[v.status]} onClick={() => navigate("/library")} />
        ))}
      </GlassCard>

      <div className={section}><h2 className="text-[17px] font-semibold">Connected platforms</h2><Link to="/settings?tab=platforms" className="text-[13px] font-medium text-brand">Manage</Link></div>
      <GlassCard className="divide-y divide-black/5 px-4">
        {PLATFORM_KEYS.map((k) => {
          const a = accounts?.find((x) => x.platform === k);
          return <div key={k} className="flex items-center justify-between py-3 text-[13.5px]"><div><p className="font-medium">{PLATFORMS[k].label}</p>{a && <p className="text-xs text-muted">{a.display_name}</p>}</div>{a ? <Badge tone="green">Connected</Badge> : <Badge>Not connected</Badge>}</div>;
        })}
      </GlassCard>
    </div>
  );
}
