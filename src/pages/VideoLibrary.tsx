import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { FileVideo, LayoutGrid, List, Search, Trash2 } from "lucide-react";
import PageHeader from "@/components/layout/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button, buttonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState, Notice, Skeleton } from "@/components/ui/feedback";
import { Input, Select } from "@/components/ui/form";
import { Dialog } from "@/components/ui/overlay";
import { useToast } from "@/components/ui/toast";
import { useDeleteDraft, useDrafts, useSignedCover, useSignedUrl } from "@/hooks/use-drafts";
import { useLocalState } from "@/hooks/use-local-state";
import { PLATFORMS, STATUS_LABEL, type VideoDraft, type VideoStatus } from "@/types";
import { formatBytes, formatDate } from "@/lib/utils";

const TONE: Record<VideoStatus, "neutral" | "amber" | "blue" | "green" | "red"> = { draft: "neutral", processing: "amber", scheduled: "blue", published: "green", failed: "red" };

export default function VideoLibrary() {
  const { data, isLoading, isError, refetch } = useDrafts();
  const remove = useDeleteDraft();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const q = params.get("q") ?? "";
  const [view, setView] = useLocalState<"grid" | "list">("chq.library.view", "grid");
  const [status, setStatus] = useState<"all" | VideoStatus>("all");
  const [sort, setSort] = useState<"newest" | "oldest" | "views">("newest");
  const [open, setOpen] = useState<VideoDraft | null>(null);
  const [confirm, setConfirm] = useState<VideoDraft | null>(null);

  const items = useMemo(() => {
    const s = q.trim().toLowerCase();
    const list = (data ?? []).filter((d) => (status === "all" || d.status === status) && (!s || d.title.toLowerCase().includes(s) || d.keywords.toLowerCase().includes(s)));
    return [...list].sort((a, b) => sort === "views" ? (b.views ?? 0) - (a.views ?? 0) : sort === "oldest" ? a.createdAt.localeCompare(b.createdAt) : b.createdAt.localeCompare(a.createdAt));
  }, [data, q, status, sort]);

  const doDelete = async () => {
    if (!confirm) return;
    try { await remove.mutateAsync(confirm); toast("Video deleted"); setConfirm(null); setOpen(null); }
    catch (e) { toast(e instanceof Error ? e.message : "Couldn’t delete the draft.", "error"); }
  };


  return (
    <>
      <PageHeader title="Video Library" description={data ? `${data.length} saved ${data.length === 1 ? "item" : "items"}` : undefined}
        actions={<Link to="/upload" className={buttonClass("primary")}>Upload video</Link>} />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <Input aria-label="Search videos" placeholder="Search videos" value={q} className="pl-8" onChange={(e) => setParams(e.target.value ? { q: e.target.value } : {}, { replace: true })} />
        </div>
        <Select aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value as "all" | VideoStatus)} className="w-auto">
          <option value="all">All statuses</option>
          {(Object.keys(STATUS_LABEL) as VideoStatus[]).map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
        </Select>
        <Select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className="w-auto">
          <option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="views">Most views</option>
        </Select>
        <div className="ml-auto inline-flex rounded-md border border-line bg-white p-0.5">
          <Button size="sm" variant="ghost" aria-label="Grid view" aria-pressed={view === "grid"} className={view === "grid" ? "bg-surface text-ink" : ""} onClick={() => setView("grid")}><LayoutGrid className="h-4 w-4" /></Button>
          <Button size="sm" variant="ghost" aria-label="List view" aria-pressed={view === "list"} className={view === "list" ? "bg-surface text-ink" : ""} onClick={() => setView("list")}><List className="h-4 w-4" /></Button>
        </div>
      </div>

      {isLoading ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"><Skeleton className="h-48" /><Skeleton className="h-48" /><Skeleton className="h-48" /></div>
      ) : isError ? (
        <Card><EmptyState icon={FileVideo} title="Couldn’t load your library" description="Something went wrong reading your saved items." action={<Button onClick={() => refetch()}>Try again</Button>} /></Card>
      ) : items.length === 0 ? (
        <Card><EmptyState icon={FileVideo} title={data && data.length ? "No matches" : "Your library is empty"} description={data && data.length ? "Try a different search or filter." : "Save a draft from Content Studio and it will show up here."} action={!data?.length ? <Link to="/upload" className={buttonClass("primary", "sm")}>Open Content Studio</Link> : undefined} /></Card>
      ) : view === "grid" ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((d) => (
            <button key={d.id} type="button" onClick={() => setOpen(d)} className="glass rounded-3xl p-3 text-left transition active:scale-[0.99] hover:bg-white/90">
              <Thumb d={d} />
              <p className="mt-2 truncate text-[13.5px] font-medium">{d.title}</p>
              <div className="mt-1 flex items-center justify-between"><Badge tone={TONE[d.status]}>{STATUS_LABEL[d.status]}</Badge><span className="text-xs text-muted">{formatDate(d.createdAt)}</span></div>
            </button>
          ))}
        </div>
      ) : (
        <Card>
          <ul className="divide-y divide-line">
            {items.map((d) => (
              <li key={d.id}>
                <button type="button" onClick={() => setOpen(d)} className="flex w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-surface">
                  <div className="w-24 shrink-0"><Thumb d={d} /></div>
                  <div className="min-w-0 flex-1"><p className="truncate text-[13.5px] font-medium">{d.title}</p><p className="truncate text-xs text-muted">{d.platforms.map((p) => PLATFORMS[p].label).join(", ") || "No platforms"} · {formatDate(d.createdAt)}</p></div>
                  <Badge tone={TONE[d.status]}>{STATUS_LABEL[d.status]}</Badge>
                </button>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Dialog open={!!open} onClose={() => setOpen(null)} title={open?.title ?? ""}
        footer={<><Button onClick={() => setOpen(null)}>Close</Button><Button variant="danger" onClick={() => open && setConfirm(open)}><Trash2 className="h-4 w-4" />Delete</Button></>}>
        {open && (
          <div className="space-y-3 text-[13px]">
            <div className="flex items-center gap-2"><Badge tone={TONE[open.status]}>{STATUS_LABEL[open.status]}</Badge><span className="text-muted">Saved {formatDate(open.createdAt)}</span></div>
            <p>{open.description || <span className="text-muted">No description.</span>}</p>
            {open.hashtags && <p className="text-sky-700">{open.hashtags}</p>}
            <p className="text-muted">Keywords: {open.keywords || "none"}</p>
            <p className="text-muted">File: {open.fileName ? `${open.fileName}${open.fileSize ? ` (${formatBytes(open.fileSize)})` : ""}` : "none attached"}</p>
            <p className="text-muted">Platforms: {open.platforms.map((p) => PLATFORMS[p].label).join(", ") || "none selected"}</p>
            {open.filePath ? <Preview path={open.filePath} /> : <Notice>No video file is attached to this item.</Notice>}
          </div>
        )}
      </Dialog>
      <Dialog open={!!confirm} onClose={() => setConfirm(null)} title="Delete this video?"
        footer={<><Button onClick={() => setConfirm(null)}>Cancel</Button><Button variant="danger" onClick={doDelete} disabled={remove.isPending}>Delete</Button></>}>
        <p className="text-[13px] text-muted">“{confirm?.title}” and its stored files will be permanently deleted. Any queued publishing jobs for it are removed too.</p>
      </Dialog>
    </>
  );
}

function Preview({ path }: { path: string }) {
  const { data, isLoading, isError } = useSignedUrl(path);
  if (isLoading) return <Skeleton className="aspect-video w-full" />;
  if (isError || !data) return <Notice tone="warn">Couldn’t load the preview.</Notice>;
  return <video src={data} controls className="aspect-video w-full rounded-md bg-ink" />;
}

function Thumb({ d }: { d: VideoDraft }) {
  const { data: cover } = useSignedCover(d.coverPath);
  return (
    <div className="grid aspect-video place-items-center overflow-hidden rounded-2xl bg-ink/90 text-white/60">
      {cover ? <img src={cover} alt="" loading="lazy" className="h-full w-full object-cover" /> : <FileVideo className="h-6 w-6" />}
    </div>
  );
}
