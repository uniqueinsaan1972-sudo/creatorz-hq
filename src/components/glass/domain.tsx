import type { LucideIcon } from "lucide-react";
import { Film } from "lucide-react";
import type { ReactNode } from "react";
import { Skeleton } from "@/components/ui/feedback";
import { useSignedCover } from "@/hooks/use-drafts";
import { cn } from "@/lib/utils";
import { PLATFORMS, PLATFORM_KEYS, type PlatformKey } from "@/types";

export function PlatformSelector({ value, onChange, connected, withAll = true, className }: {
  value: PlatformKey | "all"; onChange: (v: PlatformKey | "all") => void; connected: Set<PlatformKey>; withAll?: boolean; className?: string;
}) {
  const items: { key: PlatformKey | "all"; label: string }[] = [...(withAll ? [{ key: "all" as const, label: "All accounts" }] : []), ...PLATFORM_KEYS.map((k) => ({ key: k, label: PLATFORMS[k].label }))];
  return (
    <div role="tablist" aria-label="Account" className={cn("no-scrollbar -mx-4 flex snap-x gap-2 overflow-x-auto px-4 py-1 sm:mx-0 sm:px-0", className)}>
      {items.map((i) => {
        const on = value === i.key;
        return (
          <button key={i.key} role="tab" aria-selected={on} type="button" onClick={() => onChange(i.key)}
            className={cn("flex h-10 shrink-0 snap-start items-center gap-2 rounded-full px-4 text-[13.5px] font-medium transition active:scale-[0.98]", on ? "glass-dark text-white" : "glass text-ink")}>
            {i.key !== "all" && <span aria-hidden className={cn("h-1.5 w-1.5 rounded-full", connected.has(i.key) ? "bg-brand" : "bg-muted/40")} />}
            {i.label}
          </button>
        );
      })}
    </div>
  );
}

export function AnalyticsCard({ label, value, note, icon: Icon, loading }: { label: string; value: string; note?: string; icon: LucideIcon; loading?: boolean }) {
  return (
    <div className="glass rounded-3xl p-4">
      <div className="flex items-center justify-between text-muted"><span className="text-[12.5px]">{label}</span><Icon className="h-4 w-4" /></div>
      {loading ? <Skeleton className="mt-2 h-7 w-20" /> : <p className="mt-1.5 text-[26px] font-semibold leading-none tracking-tight">{value}</p>}
      {note && <p className="mt-1.5 text-[11.5px] leading-snug text-muted">{note}</p>}
    </div>
  );
}

export function VideoCard({ title, subtitle, coverPath, rank, right, onClick }: { title: string; subtitle?: string; coverPath?: string | null; rank?: number; right?: ReactNode; onClick?: () => void }) {
  const { data: cover } = useSignedCover(coverPath);
  const body = (
    <>
      {rank !== undefined && <span className="w-5 shrink-0 text-center text-[13px] font-semibold text-muted">{rank}</span>}
      <div className="grid aspect-video w-24 shrink-0 place-items-center overflow-hidden rounded-xl bg-ink/90 text-white/50">
        {cover ? <img src={cover} alt="" loading="lazy" className="h-full w-full object-cover" /> : <Film className="h-5 w-5" />}
      </div>
      <div className="min-w-0 flex-1 text-left"><p className="truncate text-[13.5px] font-medium">{title}</p>{subtitle && <p className="truncate text-xs text-muted">{subtitle}</p>}</div>
      {right}
    </>
  );
  const cls = "flex w-full items-center gap-3 rounded-2xl p-2 transition hover:bg-white/70";
  return onClick ? <button type="button" onClick={onClick} className={cls}>{body}</button> : <div className={cls}>{body}</div>;
}
