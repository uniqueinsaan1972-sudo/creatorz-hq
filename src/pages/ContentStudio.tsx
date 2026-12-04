import { useState, type DragEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { FileVideo, ImagePlus, UploadCloud, X } from "lucide-react";
import PageHeader from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Field, Input, Textarea } from "@/components/ui/form";
import { Notice } from "@/components/ui/feedback";
import { Tabs } from "@/components/ui/overlay";
import { useToast } from "@/components/ui/toast";
import { useCreateDraft } from "@/hooks/use-drafts";
import { useObjectUrl } from "@/hooks/use-local-state";
import { useAuth } from "@/features/auth/AuthProvider";
import { useSocialAccounts } from "@/hooks/use-social";
import { publishingService } from "@/services/publishing";
import { useQueryClient } from "@tanstack/react-query";
import { PLATFORMS, PLATFORM_KEYS, type PlatformKey } from "@/types";
import { cn, formatBytes } from "@/lib/utils";

const MAX_BYTES = 50 * 1024 * 1024; // matches the default Supabase storage limit (see migration 0002)
const VIDEO_TYPES = ["video/mp4", "video/quicktime", "video/webm"];

const metaSchema = z.object({
  title: z.string().max(100, "Keep this under 100 characters").optional(),
  description: z.string().max(5000, "Keep this under 5,000 characters").optional(),
  tags: z.string().max(500).optional(),
  caption: z.string().max(2200, "Keep this under 2,200 characters").optional(),
  hashtags: z.string().max(500).optional(),
});
const schema = z.object({
  title: z.string().trim().min(1, "Add a title").max(100, "Keep the title under 100 characters"),
  description: z.string().max(5000, "Keep this under 5,000 characters"),
  hashtags: z.string().max(500),
  keywords: z.string().max(500),
  platforms: z.array(z.enum(PLATFORM_KEYS)),
  meta: z.object({ youtube: metaSchema, instagram: metaSchema, tiktok: metaSchema, facebook: metaSchema }),
});
type StudioForm = z.infer<typeof schema>;

export default function ContentStudio() {
  const navigate = useNavigate();
  const toast = useToast();
  const create = useCreateDraft();
  const [file, setFile] = useState<File | null>(null);
  const [cover, setCover] = useState<File | null>(null);
  const [fileError, setFileError] = useState("");
  const [dragging, setDragging] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [scheduleAt, setScheduleAt] = useState("");
  const { workspace, can } = useAuth();
  const { data: accounts } = useSocialAccounts();
  const qc = useQueryClient();
  const connected = new Set(accounts?.map((a) => a.platform));
  const [tab, setTab] = useState<"main" | PlatformKey>("main");
  const videoUrl = useObjectUrl(file);
  const coverUrl = useObjectUrl(cover);

  const { register, handleSubmit, watch, setValue, reset, formState: { errors, isSubmitting } } = useForm<StudioForm>({
    resolver: zodResolver(schema),
    defaultValues: { title: "", description: "", hashtags: "", keywords: "", platforms: [], meta: { youtube: {}, instagram: {}, tiktok: {}, facebook: {} } },
  });
  const platforms = watch("platforms");
  const title = watch("title");
  const description = watch("description");
  const hashtags = watch("hashtags");

  const pickVideo = (f?: File | null) => {
    setFileError("");
    if (!f) return;
    if (!VIDEO_TYPES.includes(f.type)) return setFileError("Choose an MP4, MOV or WebM video file.");
    if (f.size > MAX_BYTES) return setFileError("This file is over 50 MB, the current storage limit. Raise the limit in Supabase on a paid plan, or choose a smaller file.");
    setFile(f);
    if (!title) setValue("title", f.name.replace(/\.[^.]+$/, "").slice(0, 100));
  };
  const pickCover = (f?: File | null) => {
    if (!f) return;
    if (!f.type.startsWith("image/")) return toast("Choose an image file for the cover.", "error");
    setCover(f);
  };
  const onDrop = (e: DragEvent) => { e.preventDefault(); setDragging(false); pickVideo(e.dataTransfer.files[0]); };

  const toggle = (k: PlatformKey) => {
    const next = platforms.includes(k) ? platforms.filter((p) => p !== k) : [...platforms, k];
    setValue("platforms", next);
    if (tab === k && !next.includes(k)) setTab("main");
  };

  const run = (mode: "draft" | "schedule") => handleSubmit(async (v) => {
    if (!can.upload) return toast("Your role can’t upload content.", "error");
    if (mode === "schedule") {
      if (!file) return toast("Add a video file before scheduling.", "error");
      if (v.platforms.length === 0) return toast("Pick at least one platform.", "error");
      const missing = v.platforms.filter((p) => !connected.has(p));
      if (missing.length) return toast(`Connect ${missing.map((p) => PLATFORMS[p].label).join(", ")} in Settings first.`, "error");
      if (scheduleAt && new Date(scheduleAt).getTime() < Date.now()) return toast("Pick a time in the future.", "error");
    }
    setProgress(0);
    try {
      const id = await create.mutateAsync({ ...v, file, cover, onProgress: setProgress });
      if (mode === "schedule") {
        try {
          await publishingService.schedule({ workspaceId: workspace!.id, videoId: id, platforms: v.platforms, scheduledFor: scheduleAt ? new Date(scheduleAt).toISOString() : undefined });
          qc.invalidateQueries({ queryKey: ["jobs"] }); qc.invalidateQueries({ queryKey: ["videos"] });
          toast(scheduleAt ? "Scheduled. It will be published at the chosen time." : "Queued. Publishing starts within a minute.");
          navigate("/publishing");
        } catch (e) {
          toast(`Saved as a draft, but scheduling failed: ${e instanceof Error ? e.message : "try again from the library."}`, "error");
          navigate("/library");
        }
      } else {
        toast("Draft saved");
        navigate("/library");
      }
      reset(); setFile(null); setCover(null); setScheduleAt("");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Couldn’t save the video. Try again.", "error");
    } finally { setProgress(null); }
  });
  const onSubmit = run("draft");

  const tabs = [{ value: "main" as const, label: "Main details" }, ...platforms.map((k) => ({ value: k, label: PLATFORMS[k].label }))];

  return (
    <>
      <PageHeader title="Content Studio" description="Prepare one video, then tailor the details for each platform." />
      <div className="mb-4"><Notice>Videos upload to your private workspace storage. Publishing only works for connected platforms that support it; YouTube is the first.</Notice></div>

      <form onSubmit={onSubmit} noValidate className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          <Card>
            <CardBody>
              <label onDragOver={(e) => { e.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={onDrop}
                className={cn("flex cursor-pointer flex-col items-center rounded-lg border border-dashed px-4 py-8 text-center transition-colors", dragging ? "border-brand bg-emerald-50" : "border-line bg-surface hover:border-brand")}>
                {file ? <FileVideo className="h-6 w-6 text-brand" /> : <UploadCloud className="h-6 w-6 text-muted" />}
                <span className="mt-2 text-[13.5px] font-medium">{file ? file.name : "Drag a video here, or click to choose"}</span>
                <span className="mt-0.5 text-xs text-muted">{file ? formatBytes(file.size) : "MP4, MOV or WebM, up to 50 MB"}</span>
                <input type="file" accept="video/*" className="sr-only" onChange={(e) => pickVideo(e.target.files?.[0])} />
              </label>
              {file && <div className="mt-2 text-right"><Button size="sm" variant="ghost" onClick={() => setFile(null)}><X className="h-3.5 w-3.5" />Remove video</Button></div>}
              {fileError && <p role="alert" className="mt-2 text-xs text-red-600">{fileError}</p>}
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Details" />
            <div className="px-4 pt-2"><Tabs tabs={tabs} value={tab} onChange={setTab} /></div>
            <CardBody className="space-y-4">
              {tab === "main" ? (
                <>
                  <Field label="Title" htmlFor="title" error={errors.title?.message}><Input id="title" {...register("title")} placeholder="A clear, specific title" /></Field>
                  <Field label="Description" htmlFor="description" error={errors.description?.message}><Textarea id="description" rows={4} {...register("description")} /></Field>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Hashtags" htmlFor="hashtags" hint="Example: #creator #tips"><Input id="hashtags" {...register("hashtags")} /></Field>
                    <Field label="Keywords" htmlFor="keywords" hint="Separate with commas"><Input id="keywords" {...register("keywords")} /></Field>
                  </div>
                  <div>
                    <p className="mb-1 text-[13px] font-medium">Platforms</p>
                    <div className="flex flex-wrap gap-2">
                      {PLATFORM_KEYS.map((k) => (
                        <button key={k} type="button" aria-pressed={platforms.includes(k)} onClick={() => toggle(k)}
                          className={cn("rounded-full border px-3 py-1 text-[13px] font-medium transition-colors", platforms.includes(k) ? "border-brand bg-emerald-50 text-brand" : "border-line text-muted hover:text-ink")}>
                          {PLATFORMS[k].label}
                        </button>
                      ))}
                    </div>
                    <p className="mt-1 text-xs text-muted">Pick platforms to unlock a tab with their own fields. Leave a field blank to reuse the main details.</p>
                  </div>
                </>
              ) : (
                <>
                  {PLATFORMS[tab].fields.map((f) => {
                    const name = `meta.${tab}.${f.name}` as const;
                    const err = errors.meta?.[tab]?.[f.name]?.message;
                    return (
                      <Field key={name} label={f.label} htmlFor={name} hint={f.hint} error={err}>
                        {f.multiline ? <Textarea id={name} rows={4} {...register(name)} /> : <Input id={name} {...register(name)} />}
                      </Field>
                    );
                  })}
                  <Notice>{PLATFORMS[tab].access}</Notice>
                </>
              )}
            </CardBody>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader title="Preview" />
            <CardBody className="space-y-3">
              <div className="aspect-video overflow-hidden rounded-md bg-ink">
                {videoUrl ? <video src={videoUrl} controls className="h-full w-full object-contain" /> : <div className="grid h-full place-items-center text-xs text-white/50">No video selected</div>}
              </div>
              <div>
                <p className="text-[13.5px] font-semibold">{title || "Your title appears here"}</p>
                <p className="mt-1 line-clamp-3 text-[13px] text-muted">{description || "Your description appears here."}</p>
                {hashtags && <p className="mt-1 text-[13px] text-sky-700">{hashtags}</p>}
              </div>
              <p className="text-xs text-muted">{platforms.length ? `For: ${platforms.map((p) => PLATFORMS[p].label).join(", ")}` : "No platforms selected"}</p>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Thumbnail / cover" />
            <CardBody>
              <label className="flex cursor-pointer items-center gap-3 rounded-md border border-dashed border-line p-3 hover:border-brand">
                {coverUrl ? <img src={coverUrl} alt="Selected cover" className="h-12 w-20 rounded object-cover" /> : <span className="grid h-12 w-20 place-items-center rounded bg-surface text-muted"><ImagePlus className="h-5 w-5" /></span>}
                <span className="text-[13px]">{cover ? cover.name : "Choose an image"}</span>
                <input type="file" accept="image/*" className="sr-only" onChange={(e) => pickCover(e.target.files?.[0])} />
              </label>
            </CardBody>
          </Card>

          {can.publish && (
            <Card>
              <CardHeader title="Publish" />
              <CardBody className="space-y-3">
                <Field label="Schedule for" htmlFor="at" hint="Leave empty to publish as soon as possible.">
                  <Input id="at" type="datetime-local" value={scheduleAt} onChange={(e) => setScheduleAt(e.target.value)} />
                </Field>
                {platforms.some((p) => !connected.has(p)) && (
                  <p className="text-xs text-amber-700">Not connected: {platforms.filter((p) => !connected.has(p)).map((p) => PLATFORMS[p].label).join(", ")}. Connect them in Settings to publish.</p>
                )}
                <Button variant="secondary" className="w-full" disabled={isSubmitting} onClick={run("schedule")}>{scheduleAt ? "Schedule" : "Publish now"}</Button>
              </CardBody>
            </Card>
          )}
          {progress !== null && file && (
            <div role="progressbar" aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100} className="h-2 overflow-hidden rounded-full bg-line">
              <div className="h-full bg-brand transition-[width]" style={{ width: `${Math.round(progress * 100)}%` }} />
            </div>
          )}
          <Button type="submit" variant="primary" className="w-full" disabled={isSubmitting || !can.upload}>{isSubmitting ? (progress !== null && file ? `Uploading ${Math.round(progress * 100)}%` : "Saving…") : "Save as draft"}</Button>
        </div>
      </form>
    </>
  );
}
