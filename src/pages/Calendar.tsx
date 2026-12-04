import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";
import PageHeader from "@/components/layout/PageHeader";
import { GlassButton, GlassInput, GlassModal } from "@/components/glass/primitives";
import { Badge } from "@/components/ui/badge";
import { Field } from "@/components/ui/form";
import { useToast } from "@/components/ui/toast";
import { useAuth } from "@/features/auth/AuthProvider";
import { useJobAction, useJobs, useReschedule } from "@/hooks/use-publishing";
import { errMsg } from "@/lib/supabase";
import { cn } from "@/lib/utils";
import { PLATFORMS, type JobStatus, type PublishJob } from "@/types";

type View = "month" | "week" | "day";
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();
const weekStart = (d: Date) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
const addDays = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const hhmm = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
const toLocalInput = (iso: string) => { const d = new Date(iso); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };
const TONE: Record<JobStatus, string> = { queued: "bg-sky-50 text-sky-700", processing: "bg-amber-50 text-amber-700", published: "bg-emerald-50 text-emerald-700", failed: "bg-red-50 text-red-700", cancelled: "bg-surface text-muted" };
const LABEL: Record<JobStatus, string> = { queued: "Queued", processing: "Publishing…", published: "Published", failed: "Failed", cancelled: "Cancelled" };

export default function Calendar() {
  const [view, setView] = useState<View>("month");
  const [cursor, setCursor] = useState(() => new Date());
  const [open, setOpen] = useState<PublishJob | null>(null);
  const [when, setWhen] = useState("");
  const { data: jobs } = useJobs();
  const { can } = useAuth();
  const resched = useReschedule();
  const act = useJobAction();
  const toast = useToast();

  const live = useMemo(() => (jobs ?? []).filter((j) => j.status !== "cancelled" || view === "day"), [jobs, view]);
  const on = (d: Date) => live.filter((j) => sameDay(new Date(j.scheduled_for), d)).sort((a, b) => a.scheduled_for.localeCompare(b.scheduled_for));

  const move = (n: number) => setCursor(view === "month" ? new Date(cursor.getFullYear(), cursor.getMonth() + n, 1) : addDays(cursor, view === "week" ? 7 * n : n));
  const title = view === "month" ? cursor.toLocaleString(undefined, { month: "long", year: "numeric" })
    : view === "week" ? `${weekStart(cursor).toLocaleDateString(undefined, { month: "short", day: "numeric" })} – ${addDays(weekStart(cursor), 6).toLocaleDateString(undefined, { month: "short", day: "numeric" })}`
    : cursor.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });

  const Chip = ({ j }: { j: PublishJob }) => (
    <button type="button" onClick={() => { setOpen(j); setWhen(toLocalInput(j.scheduled_for)); }} title={j.videos?.title ?? "Video"}
      className={cn("mt-0.5 block w-full truncate rounded-lg px-1.5 py-1 text-left text-[11px] font-medium", TONE[j.status])}>
      {hhmm(j.scheduled_for)} {PLATFORMS[j.platform].label}: {j.videos?.title ?? "Video"}
    </button>
  );

  const reschedule = async () => {
    if (!open) return;
    const t = new Date(when);
    if (Number.isNaN(t.getTime()) || t.getTime() < Date.now()) return toast("Pick a time in the future.", "error");
    try { await resched.mutateAsync({ jobId: open.id, scheduledFor: t.toISOString() }); toast("Rescheduled"); setOpen(null); }
    catch (e) { toast(errMsg(e), "error"); }
  };
  const cancel = async () => {
    if (!open) return;
    try { await act.mutateAsync({ action: "cancel", jobId: open.id }); toast("Cancelled"); setOpen(null); }
    catch (e) { toast(errMsg(e), "error"); }
  };

  const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
  const offset = (first.getDay() + 6) % 7;
  const total = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate();
  const today = new Date();

  return (
    <div>
      <PageHeader title="Calendar" description="Scheduled, published and failed posts. Open a post to reschedule or cancel it."
        actions={<Link to="/upload" className="glass inline-flex h-10 items-center rounded-full px-4 text-[13px] font-medium">Schedule a video</Link>} />
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="glass flex rounded-full p-1">{(["month", "week", "day"] as View[]).map((v) => <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)} className={cn("h-8 rounded-full px-4 text-[13px] font-medium capitalize", view === v ? "bg-ink text-white" : "text-muted")}>{v}</button>)}</div>
        <div className="ml-auto flex items-center gap-1.5">
          <GlassButton size="sm" aria-label="Previous" onClick={() => move(-1)}><ChevronLeft className="h-4 w-4" /></GlassButton>
          <GlassButton size="sm" onClick={() => setCursor(new Date())}>Today</GlassButton>
          <GlassButton size="sm" aria-label="Next" onClick={() => move(1)}><ChevronRight className="h-4 w-4" /></GlassButton>
        </div>
      </div>
      <p className="mb-3 px-1 text-[15px] font-semibold">{title}</p>

      {view === "month" && (
        <div className="glass overflow-hidden rounded-3xl">
          <div className="grid grid-cols-7 border-b border-black/5 text-center text-[11px] font-medium text-muted">{DAYS.map((d) => <div key={d} className="py-2">{d.slice(0, 1)}<span className="hidden sm:inline">{d.slice(1)}</span></div>)}</div>
          <div className="grid grid-cols-7">
            {Array.from({ length: 42 }, (_, i) => i - offset + 1).map((n, i) => {
              const inMonth = n >= 1 && n <= total;
              const d = new Date(cursor.getFullYear(), cursor.getMonth(), n);
              const items = inMonth ? on(d) : [];
              return (
                <div key={i} className={cn("min-h-[64px] border-b border-r border-black/5 p-1 sm:min-h-[96px] sm:p-1.5", !inMonth && "bg-black/[0.02]")}>
                  {inMonth && <button type="button" onClick={() => { setCursor(d); setView("day"); }} className={cn("inline-grid h-6 w-6 place-items-center rounded-full text-xs", sameDay(d, today) ? "bg-brand text-white" : "text-muted")}>{n}</button>}
                  <div className="hidden sm:block">{items.slice(0, 2).map((j) => <Chip key={j.id} j={j} />)}{items.length > 2 && <p className="mt-0.5 text-[11px] text-muted">+{items.length - 2} more</p>}</div>
                  {items.length > 0 && <div className="mt-1 flex flex-wrap gap-0.5 sm:hidden">{items.slice(0, 3).map((j) => <span key={j.id} className={cn("h-1.5 w-1.5 rounded-full", j.status === "published" ? "bg-emerald-500" : j.status === "failed" ? "bg-red-500" : "bg-sky-500")} />)}</div>}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {view === "week" && (
        <div className="grid gap-2 sm:grid-cols-7">
          {Array.from({ length: 7 }, (_, i) => addDays(weekStart(cursor), i)).map((d) => (
            <div key={d.toISOString()} className={cn("glass min-h-[88px] rounded-2xl p-2.5", sameDay(d, today) && "ring-2 ring-brand")}>
              <button type="button" onClick={() => { setCursor(d); setView("day"); }} className="text-xs font-semibold">{DAYS[(d.getDay() + 6) % 7]} {d.getDate()}</button>
              {on(d).map((j) => <Chip key={j.id} j={j} />)}
              {on(d).length === 0 && <p className="mt-1 text-[11px] text-muted">Nothing</p>}
            </div>
          ))}
        </div>
      )}

      {view === "day" && (
        <div className="glass rounded-3xl p-3">
          {on(cursor).length === 0 ? <p className="px-2 py-8 text-center text-[13.5px] text-muted">Nothing scheduled for this day. <Link to="/upload" className="font-medium text-brand">Schedule a video</Link></p> : on(cursor).map((j) => (
            <button key={j.id} type="button" onClick={() => { setOpen(j); setWhen(toLocalInput(j.scheduled_for)); }} className="flex w-full items-center gap-3 rounded-2xl p-3 text-left hover:bg-white/70">
              <span className="w-14 shrink-0 text-[13px] font-semibold">{hhmm(j.scheduled_for)}</span>
              <span className="min-w-0 flex-1"><span className="block truncate text-[14px] font-medium">{j.videos?.title ?? "Video"}</span><span className="text-xs text-muted">{PLATFORMS[j.platform].label}</span></span>
              <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium", TONE[j.status])}>{LABEL[j.status]}</span>
            </button>
          ))}
        </div>
      )}

      <GlassModal open={!!open} onClose={() => setOpen(null)} title={open?.videos?.title ?? "Scheduled post"}
        footer={<><GlassButton onClick={() => setOpen(null)}>Close</GlassButton>{open?.status === "queued" && can.publish && <GlassButton tone="green" disabled={resched.isPending} onClick={reschedule}>Reschedule</GlassButton>}</>}>
        {open && (
          <div className="space-y-3 text-[13.5px]">
            <div className="flex items-center gap-2"><Badge>{PLATFORMS[open.platform].label}</Badge><span className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium", TONE[open.status])}>{LABEL[open.status]}</span></div>
            <p className="text-muted">{new Date(open.scheduled_for).toLocaleString()}</p>
            {open.last_error && <p className="text-red-600">{open.last_error}</p>}
            {open.external_url && <a href={open.external_url} target="_blank" rel="noreferrer" className="font-medium text-brand">Open the published post</a>}
            {open.status === "queued" && can.publish && (
              <>
                <Field label="New date and time" htmlFor="rs"><GlassInput id="rs" type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} /></Field>
                <button type="button" onClick={cancel} className="text-[13px] font-medium text-red-600">Cancel this post</button>
              </>
            )}
            {open.status === "failed" && <Link to="/publishing" className="font-medium text-brand">Retry from Publishing</Link>}
          </div>
        )}
      </GlassModal>
    </div>
  );
}
