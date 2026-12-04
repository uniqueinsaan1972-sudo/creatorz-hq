import { useState } from "react";
import { Link } from "react-router-dom";
import { Activity, CheckCircle2, Circle, Eye, Film, TrendingUp, UploadCloud, UserPlus, Users } from "lucide-react";
import PageHeader from "@/components/layout/PageHeader";
import StatCard from "@/components/dashboard/StatCard";
import ChartPanel from "@/components/dashboard/ChartPanel";
import DateRangeFilter, { defaultRange, type RangeValue } from "@/components/dashboard/DateRangeFilter";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { EmptyState, Skeleton } from "@/components/ui/feedback";
import { useDrafts } from "@/hooks/use-drafts";
import { useJobs } from "@/hooks/use-publishing";
import { useAuth } from "@/features/auth/AuthProvider";
import { useSocialAccounts } from "@/hooks/use-social";
import { PLATFORMS, PLATFORM_KEYS, STATUS_LABEL } from "@/types";
import { formatDate } from "@/lib/utils";

const NO_DATA = "Connect a platform to see this";

export default function Overview() {
  const { profile, user } = useAuth();
  const first = (profile?.displayName || user?.email?.split("@")[0] || "there").split(" ")[0];
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const [range, setRange] = useState<RangeValue>(defaultRange);
  const { data: drafts, isLoading } = useDrafts();
  const count = drafts?.length ?? 0;
  const published = drafts?.filter((d) => d.status === "published").length ?? 0;
  const { data: accounts } = useSocialAccounts();
  const connected = new Set(accounts?.map((a) => a.platform));

  const steps = [
    { done: count > 0, label: "Save your first draft", to: "/studio" },
    { done: (accounts?.length ?? 0) > 0, label: "Connect a platform", to: "/settings" },
    { done: false, label: "Invite a teammate (Phase 8)", to: "/team" },
  ];

  return (
    <>
      <PageHeader title={`${greeting}, ${first}`} description="Your numbers appear here once a platform is connected. Nothing on this page is sample data."
        actions={<Link to="/studio" className={buttonClass("primary")}><UploadCloud className="h-4 w-4" />Upload video</Link>} />

      <div className="mb-4"><DateRangeFilter value={range} onChange={setRange} /></div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard label="Total views" value="—" note={NO_DATA} icon={Eye} />
        <StatCard label="Subscribers" value="—" note={NO_DATA} icon={Users} />
        <StatCard label="Followers" value="—" note={NO_DATA} icon={UserPlus} />
        <StatCard label="Subscriber growth" value="—" note={NO_DATA} icon={TrendingUp} />
        <StatCard label="Published videos" value={String(published)} note="Published through Creator HQ" icon={Film} />
        <StatCard label="Engagement rate" value="—" note={NO_DATA} icon={Activity} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <ChartPanel title="Views" data={[]} emptyText="Views from your connected platforms will be charted here." />
        <ChartPanel title="Subscriber growth" data={[]} emptyText="Growth appears after your first analytics sync." />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Recent uploads" description="Your latest videos" action={<Link to="/library" className="text-[13px] font-medium text-brand">View all</Link>} />
          {isLoading ? (
            <CardBody className="space-y-2"><Skeleton className="h-10" /><Skeleton className="h-10" /></CardBody>
          ) : count === 0 ? (
            <EmptyState icon={UploadCloud} title="No videos yet" description="Add a video in Content Studio and save it as a draft." action={<Link to="/studio" className={buttonClass("secondary", "sm")}>Open Content Studio</Link>} />
          ) : (
            <ul className="divide-y divide-line">
              {drafts!.slice(0, 5).map((d) => (
                <li key={d.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                  <div className="min-w-0"><p className="truncate text-[13.5px] font-medium">{d.title}</p><p className="text-xs text-muted">Saved {formatDate(d.createdAt)}</p></div>
                  <Badge>{STATUS_LABEL[d.status]}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader title="Getting started" />
          <ul className="space-y-1 p-3">
            {steps.map((s) => (
              <li key={s.label}>
                <Link to={s.to} className="flex items-center gap-2.5 rounded-md px-2 py-2 text-[13px] hover:bg-surface">
                  {s.done ? <CheckCircle2 className="h-4 w-4 text-brand" /> : <Circle className="h-4 w-4 text-muted" />}
                  <span className={s.done ? "text-muted line-through" : ""}>{s.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader title="Connected platforms" />
          <ul className="divide-y divide-line">
            {PLATFORM_KEYS.map((k) => (
              <li key={k} className="flex items-center justify-between px-4 py-2.5 text-[13.5px]"><span>{PLATFORMS[k].label}</span>{connected.has(k) ? <Badge tone="green">Connected</Badge> : <Badge>Not connected</Badge>}</li>
            ))}
          </ul>
        </Card>
        <UpcomingCard />
        <Card><CardHeader title="Top-performing videos" /><EmptyState icon={Film} title="No performance data" description="Ranking starts after analytics sync." /></Card>
      </div>
    </>
  );
}

function UpcomingCard() {
  const { data } = useJobs();
  const upcoming = (data ?? []).filter((j) => j.status === "queued" || j.status === "processing").sort((a, b) => a.scheduled_for.localeCompare(b.scheduled_for)).slice(0, 4);
  return (
    <Card>
      <CardHeader title="Upcoming scheduled posts" />
      {upcoming.length === 0 ? <EmptyState icon={Film} title="Nothing scheduled" description="Schedule a video from Content Studio." /> : (
        <ul className="divide-y divide-line">
          {upcoming.map((j) => (
            <li key={j.id} className="px-4 py-2.5"><p className="truncate text-[13.5px] font-medium">{j.videos?.title ?? "Video"}</p>
              <p className="text-xs text-muted">{PLATFORMS[j.platform].label} · {new Date(j.scheduled_for).toLocaleString()}</p></li>
          ))}
        </ul>
      )}
    </Card>
  );
}
