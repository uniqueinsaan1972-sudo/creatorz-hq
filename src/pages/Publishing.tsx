import { useState } from "react";
import { Link } from "react-router-dom";
import { Clock, ExternalLink, FileVideo, RotateCw } from "lucide-react";
import PageHeader from "@/components/layout/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button, buttonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState, Notice, Skeleton } from "@/components/ui/feedback";
import { Tabs } from "@/components/ui/overlay";
import { useToast } from "@/components/ui/toast";
import { useAuth } from "@/features/auth/AuthProvider";
import { useDrafts } from "@/hooks/use-drafts";
import { useJobAction, useJobs } from "@/hooks/use-publishing";
import { useSocialAccounts } from "@/hooks/use-social";
import { errMsg } from "@/lib/supabase";
import { formatDate } from "@/lib/utils";
import { PLATFORMS, type JobStatus, type PublishJob } from "@/types";

type Tab = "upcoming" | "history" | "failed" | "drafts";
const TONE: Record<JobStatus, "neutral" | "blue" | "amber" | "green" | "red"> = { queued: "blue", processing: "amber", published: "green", failed: "red", cancelled: "neutral" };
const LABEL: Record<JobStatus, string> = { queued: "Queued", processing: "Publishing…", published: "Published", failed: "Failed", cancelled: "Cancelled" };

export default function Publishing() {
  const [tab, setTab] = useState<Tab>("upcoming");
  const { can } = useAuth();
  const toast = useToast();
  const { data: jobs, isLoading, isError, refetch } = useJobs();
  const { data: drafts } = useDrafts();
  const { data: accounts } = useSocialAccounts();
  const act = useJobAction();

  const list = (jobs ?? []).filter((j) =>
    tab === "upcoming" ? j.status === "queued" || j.status === "processing" : tab === "history" ? j.status === "published" || j.status === "cancelled" : j.status === "failed");
  const count = (f: (j: PublishJob) => boolean) => (jobs ?? []).filter(f).length;

  const doAct = async (action: "retry" | "cancel", id: string) => {
    try { await act.mutateAsync({ action, jobId: id }); toast(action === "retry" ? "Queued again. Publishing starts within a minute." : "Cancelled"); }
    catch (e) { toast(errMsg(e), "error"); }
  };

  return (
    <>
      <PageHeader title="Publishing" description="Queue, schedule and review posts. A background worker checks the queue every minute." />
      {accounts && accounts.length === 0 && (
        <div className="mb-4"><Notice tone="warn">No platform is connected, so nothing can be published. <Link to="/settings" className="font-medium underline">Connect one in Settings</Link>.</Notice></div>
      )}
      <Tabs value={tab} onChange={setTab} tabs={[
        { value: "upcoming", label: `Upcoming (${count((j) => j.status === "queued" || j.status === "processing")})` },
        { value: "history", label: "History" },
        { value: "failed", label: `Failed (${count((j) => j.status === "failed")})` },
        { value: "drafts", label: `Drafts (${drafts?.filter((d) => d.status === "draft").length ?? 0})` },
      ]} />
      <Card className="mt-4">
        {tab === "drafts" ? (
          (drafts ?? []).filter((d) => d.status === "draft").length ? (
            <ul className="divide-y divide-line">
              {drafts!.filter((d) => d.status === "draft").map((d) => (
                <li key={d.id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0"><p className="truncate text-[13.5px] font-medium">{d.title}</p><p className="text-xs text-muted">Saved {formatDate(d.createdAt)}</p></div>
                  <Badge>Draft</Badge>
                </li>
              ))}
            </ul>
          ) : <EmptyState icon={FileVideo} title="No drafts" description="Save a draft in Content Studio to see it here." action={<Link to="/upload" className={buttonClass("primary", "sm")}>Open Content Studio</Link>} />
        ) : isLoading ? (
          <div className="space-y-2 p-4"><Skeleton className="h-12" /><Skeleton className="h-12" /></div>
        ) : isError ? (
          <EmptyState icon={RotateCw} title="Couldn’t load jobs" action={<Button onClick={() => refetch()}>Try again</Button>} />
        ) : list.length === 0 ? (
          <EmptyState icon={Clock} title={tab === "upcoming" ? "Nothing queued" : tab === "failed" ? "No failed jobs" : "No history yet"} description={tab === "upcoming" ? "Schedule a video from Content Studio." : undefined} />
        ) : (
          <ul className="divide-y divide-line">
            {list.map((j) => (
              <li key={j.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate text-[13.5px] font-medium">{j.videos?.title ?? "Video"}</p>
                  <p className="text-xs text-muted">{PLATFORMS[j.platform].label} · {new Date(j.scheduled_for).toLocaleString()}</p>
                  {j.last_error && <p className="mt-1 text-xs text-red-600">{j.last_error}</p>}
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone={TONE[j.status]}>{LABEL[j.status]}</Badge>
                  {j.external_url && <a href={j.external_url} target="_blank" rel="noreferrer" className={buttonClass("secondary", "sm")}><ExternalLink className="h-3.5 w-3.5" />Open</a>}
                  {can.publish && j.status === "failed" && <Button size="sm" disabled={act.isPending} onClick={() => doAct("retry", j.id)}><RotateCw className="h-3.5 w-3.5" />Retry</Button>}
                  {can.publish && j.status === "queued" && <Button size="sm" disabled={act.isPending} onClick={() => doAct("cancel", j.id)}>Cancel</Button>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
