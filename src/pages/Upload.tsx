import { useState, type DragEvent, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { Check, ChevronLeft, Copy, FileVideo, ImagePlus, Pencil, RefreshCw, X } from "lucide-react";
import { GlassButton, GlassCard, GlassInput, GlassModal, GlassTextarea } from "@/components/glass/primitives";
import { Notice } from "@/components/ui/feedback";
import { Field } from "@/components/ui/form";
import { useToast } from "@/components/ui/toast";
import { useAuth } from "@/features/auth/AuthProvider";
import { useAiStatus, useCreatorProfile, LANGUAGES } from "@/hooks/use-ai";
import { useCreateDraft } from "@/hooks/use-drafts";
import { useObjectUrl } from "@/hooks/use-local-state";
import { useSocialAccounts } from "@/hooks/use-social";
import { useVideoMeta } from "@/hooks/use-video-meta";
import { errMsg } from "@/lib/supabase";
import { cn, formatBytes } from "@/lib/utils";
import { aiService, type Brief, type TitleOption } from "@/services/ai";
import { publishingService } from "@/services/publishing";
import { PLATFORMS, PLATFORM_KEYS, PUBLISHABLE, type PlatformKey, type PlatformMeta } from "@/types";

const STEPS = ["Video", "Describe", "Titles", "Descriptions", "Hashtags", "Platforms", "Review"];
const MAX_BYTES = 50 * 1024 * 1024; // default Supabase storage limit; see migration 0002
const VIDEO_TYPES = ["video/mp4", "video/quicktime", "video/webm"];
const COPY_FIELDS: Record<PlatformKey, { name: keyof PlatformMeta; label: string; multiline?: boolean }[]> = {
  youtube: [{ name: "description", label: "Description", multiline: true }, { name: "tags", label: "Tags (comma separated)" }],
  instagram: [{ name: "caption", label: "Caption", multiline: true }, { name: "hashtags", label: "Hashtags" }],
  tiktok: [{ name: "caption", label: "Caption", multiline: true }, { name: "hashtags", label: "Hashtags" }],
  facebook: [{ name: "caption", label: "Post description", multiline: true }],
};
const emptyCopy = (): Record<PlatformKey, PlatformMeta> => ({ youtube: {}, instagram: {}, tiktok: {}, facebook: {} });
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;

function Chip({ label, on, onToggle, onRemove }: { label: string; on: boolean; onToggle: () => void; onRemove?: () => void }) {
  return (
    <span className={cn("inline-flex items-center overflow-hidden rounded-full text-[13px] font-medium", on ? "bg-brand text-white" : "glass text-ink")}>
      <button type="button" aria-pressed={on} onClick={onToggle} className="py-1.5 pl-3 pr-2">{label}</button>
      {onRemove && <button type="button" aria-label={`Remove ${label}`} onClick={onRemove} className="py-1.5 pl-0.5 pr-2.5 opacity-70 hover:opacity-100"><X className="h-3.5 w-3.5" /></button>}
    </span>
  );
}

function Seg<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: { v: T; label: string }[] }) {
  return (
    <div className="glass flex rounded-full p-1">
      {items.map((i) => <button key={i.v} type="button" aria-pressed={value === i.v} onClick={() => onChange(i.v)} className={cn("h-9 flex-1 rounded-full px-3 text-[13px] font-medium transition", value === i.v ? "bg-ink text-white" : "text-muted")}>{i.label}</button>)}
    </div>
  );
}

export default function Upload() {
  const navigate = useNavigate();
  const loc = useLocation();
  const idea = (loc.state as { idea?: string } | null)?.idea;
  const toast = useToast();
  const qc = useQueryClient();
  const { workspace, can } = useAuth();
  const [profile] = useCreatorProfile();
  const ai = useAiStatus();
  const aiReady = ai.data === true;
  const { data: accounts } = useSocialAccounts();
  const create = useCreateDraft();
  const connected = new Map(accounts?.map((a) => [a.platform, a.display_name]));
  const viaPubler = new Set(accounts?.filter((a) => a.via === "publer").map((a) => a.platform));
  const publishable = (p: PlatformKey) => PUBLISHABLE.includes(p) || viaPubler.has(p);

  const [step, setStep] = useState(0);
  // 1 video
  const [file, setFile] = useState<File | null>(null);
  const [cover, setCover] = useState<File | null>(null);
  const [fileErr, setFileErr] = useState("");
  const [drag, setDrag] = useState(false);
  const vm = useVideoMeta(file);
  const coverUrl = useObjectUrl(cover);
  // 2 brief
  const [brief, setBrief] = useState<Brief>({ about: idea ?? "", niche: profile.niche, audience: profile.audience, language: profile.language || "English", keywords: "" });
  // 3 titles
  const [options, setOptions] = useState<TitleOption[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [editing, setEditing] = useState<number | null>(null);
  const [mainTitle, setMainTitle] = useState("");
  const [sameTitle, setSameTitle] = useState(true);
  const [titles, setTitles] = useState<Partial<Record<PlatformKey, string>>>({});
  // 4 copy
  const [copy, setCopy] = useState(emptyCopy());
  const [copyTab, setCopyTab] = useState<PlatformKey>("youtube");
  // 5 tags
  const [groups, setGroups] = useState({ broad: [] as string[], niche: [] as string[], topic: [] as string[], custom: [] as string[] });
  const [picked, setPicked] = useState<string[]>([]);
  const [keywords, setKeywords] = useState<string[]>([]);
  const [customTag, setCustomTag] = useState("");
  const [customKw, setCustomKw] = useState("");
  // 6-7
  const [platforms, setPlatforms] = useState<PlatformKey[]>([]);
  const [previewTab, setPreviewTab] = useState<PlatformKey | null>(null);
  const [scheduleAt, setScheduleAt] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const [confirm, setConfirm] = useState<"publish" | "schedule" | null>(null);
  // AI
  const [busy, setBusy] = useState("");
  const [aiError, setAiError] = useState("");

  const titleFor = (p: PlatformKey) => (sameTitle ? mainTitle : titles[p] ?? mainTitle);
  const allTags = [...groups.broad, ...groups.niche, ...groups.topic, ...groups.custom];

  async function run<T>(kind: string, fn: () => Promise<T>, ok: (r: T) => void) {
    setBusy(kind); setAiError("");
    try { ok(await fn()); } catch (e) { setAiError(errMsg(e)); } finally { setBusy(""); }
  }
  const briefReady = brief.about.trim().length >= 10;

  const genTitles = () => run("titles", () => aiService.titles(workspace!.id, brief), (r) => {
    if (!r.options.length) return setAiError("The AI didn’t return any titles. Try again.");
    setOptions(r.options); setSelected(null); setEditing(null);
  });
  const genCopy = () => run("copy", () => aiService.descriptions(workspace!.id, brief, mainTitle), (r) => setCopy({
    youtube: { description: r.youtube.description, tags: r.youtube.tags.join(", ") },
    instagram: { caption: r.instagram.caption, hashtags: r.instagram.hashtags.join(" ") },
    tiktok: { caption: r.tiktok.caption, hashtags: r.tiktok.hashtags.join(" ") },
    facebook: { caption: r.facebook.caption },
  }));
  const genTags = () => run("tags", () => aiService.hashtags(workspace!.id, brief, mainTitle), (r) => {
    setGroups((g) => ({ broad: r.broad, niche: r.niche, topic: r.topic, custom: g.custom }));
    setPicked([...r.broad, ...r.niche, ...r.topic, ...groups.custom]);
    setKeywords(r.keywords);
  });

  const pickVideo = (f?: File | null) => {
    setFileErr("");
    if (!f) return;
    if (!VIDEO_TYPES.includes(f.type)) return setFileErr("Choose an MP4, MOV or WebM video file.");
    if (f.size > MAX_BYTES) return setFileErr("This file is over 50 MB, the current storage limit. Raise the limit in Supabase on a paid plan, or choose a smaller file.");
    setFile(f);
  };
  const onDrop = (e: DragEvent) => { e.preventDefault(); setDrag(false); pickVideo(e.dataTransfer.files[0]); };
  const pickCover = (f?: File | null) => {
    if (!f) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(f.type)) return toast("Choose a JPG, PNG or WebP image.", "error");
    if (f.size > 5 * 1024 * 1024) return toast("Use an image under 5 MB.", "error");
    setCover(f);
  };

  const addTag = () => {
    const t = "#" + customTag.trim().replace(/^#+/, "").replace(/\s+/g, "");
    if (t.length < 2) return;
    if (!allTags.includes(t)) setGroups((g) => ({ ...g, custom: [...g.custom, t] }));
    setPicked((p) => (p.includes(t) ? p : [...p, t]));
    setCustomTag("");
  };
  const removeTag = (t: string) => { setGroups((g) => ({ broad: g.broad.filter((x) => x !== t), niche: g.niche.filter((x) => x !== t), topic: g.topic.filter((x) => x !== t), custom: g.custom.filter((x) => x !== t) })); setPicked((p) => p.filter((x) => x !== t)); };
  const addKw = () => { const k = customKw.trim(); if (k && !keywords.includes(k)) setKeywords([...keywords, k]); setCustomKw(""); };
  const copyText = async (text: string) => { try { await navigator.clipboard.writeText(text); toast("Copied"); } catch { toast("Couldn’t copy. Select the text and copy it manually.", "error"); } };

  const hashtagStr = picked.join(" ");
  const caption = (p: PlatformKey) => {
    const body = copy[p].caption ?? "";
    const head = !sameTitle ? (titles[p] ?? "").trim() : "";
    return head ? `${head}\n\n${body}` : body;
  };
  const buildMeta = (): Record<PlatformKey, PlatformMeta> => ({
    youtube: { title: titleFor("youtube").slice(0, 100), description: (copy.youtube.description ?? "").slice(0, 5000), tags: (copy.youtube.tags ?? keywords.join(", ")).slice(0, 500) },
    instagram: { caption: caption("instagram").slice(0, 2200), hashtags: (copy.instagram.hashtags || hashtagStr).slice(0, 500) },
    tiktok: { caption: caption("tiktok").slice(0, 2200), hashtags: (copy.tiktok.hashtags || hashtagStr).slice(0, 500) },
    facebook: { caption: caption("facebook").slice(0, 2200) },
  });

  async function submit(mode: "draft" | "schedule" | "publish") {
    setConfirm(null);
    if (!can.upload) return toast("Your role can’t upload content.", "error");
    if (!mainTitle.trim()) { setStep(2); return toast("Choose or write a title first.", "error"); }
    if (mode !== "draft") {
      if (!can.publish) return toast("Your role can’t publish or schedule.", "error");
      if (!file) return toast("Add a video file before publishing.", "error");
      if (platforms.length === 0) return toast("Pick at least one platform.", "error");
      const bad = platforms.find((p) => !publishable(p) || !connected.has(p));
      if (bad) return toast(!publishable(bad) ? `${PLATFORMS[bad].label} can’t publish yet. Save a draft instead.` : `Connect ${PLATFORMS[bad].label} in Settings first.`, "error");
      if (mode === "schedule" && (!scheduleAt || new Date(scheduleAt).getTime() < Date.now())) return toast("Pick a time in the future.", "error");
    }
    setProgress(0);
    try {
      const id = await create.mutateAsync({
        title: mainTitle.trim().slice(0, 100), description: (copy.youtube.description || brief.about).slice(0, 5000), hashtags: hashtagStr.slice(0, 500), keywords: keywords.join(", ").slice(0, 500),
        platforms, meta: buildMeta(), file, cover, onProgress: setProgress,
      });
      if (mode === "draft") { toast("Draft saved"); return navigate("/library"); }
      try {
        await publishingService.schedule({ workspaceId: workspace!.id, videoId: id, platforms, scheduledFor: mode === "schedule" ? new Date(scheduleAt).toISOString() : undefined });
        qc.invalidateQueries({ queryKey: ["jobs"] }); qc.invalidateQueries({ queryKey: ["videos"] });
        toast(mode === "schedule" ? "Scheduled. It publishes at the chosen time, even if the app is closed." : "Queued. Publishing starts within a minute.");
        navigate("/publishing");
      } catch (e) { toast(`Saved as a draft, but publishing failed: ${errMsg(e)}`, "error"); navigate("/library"); }
    } catch (e) { toast(errMsg(e), "error"); } finally { setProgress(null); }
  }

  const aiNotice = ai.isLoading ? null : !aiReady && (
    <Notice tone="warn">AI isn’t set up on the server yet (no ANTHROPIC_API_KEY). You can still write everything by hand.</Notice>
  );
  const AiButton = ({ kind, onClick, label, again }: { kind: string; onClick: () => void; label: string; again?: boolean }) => (
    <GlassButton tone="green" size="lg" className="w-full" disabled={!aiReady || !briefReady || busy !== "" || (kind !== "titles" && !mainTitle)} onClick={onClick}>
      {busy === kind ? <><RefreshCw className="h-4 w-4 animate-spin" />Generating…</> : again ? <><RefreshCw className="h-4 w-4" />{label}</> : label}
    </GlassButton>
  );

  let body: ReactNode;
  if (step === 0) {
    body = (
      <>
        <label onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={onDrop}
          className={cn("glass flex cursor-pointer flex-col items-center rounded-3xl border-2 border-dashed px-4 py-10 text-center transition", drag ? "border-brand bg-emerald-50/70" : "border-transparent")}>
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-ink text-white"><FileVideo className="h-6 w-6" /></span>
          <span className="mt-3 text-[15px] font-semibold">{file ? file.name : "Choose a video"}</span>
          <span className="mt-0.5 text-xs text-muted">{file ? "Tap to replace" : "Tap to browse, or drop a file here. MP4, MOV or WebM, up to 50 MB."}</span>
          <input type="file" accept="video/mp4,video/quicktime,video/webm" className="sr-only" onChange={(e) => pickVideo(e.target.files?.[0])} />
        </label>
        {fileErr && <p role="alert" className="text-[13px] text-red-600">{fileErr}</p>}
        {file && vm.url && (
          <GlassCard className="space-y-3 p-3">
            <video src={vm.url} controls playsInline className="aspect-video w-full rounded-2xl bg-ink" />
            <dl className="grid grid-cols-3 gap-2 text-center text-xs">
              <div><dt className="text-muted">Size</dt><dd className="font-medium">{formatBytes(file.size)}</dd></div>
              <div><dt className="text-muted">Length</dt><dd className="font-medium">{vm.info ? mmss(vm.info.duration) : "…"}</dd></div>
              <div><dt className="text-muted">Resolution</dt><dd className="font-medium">{vm.info ? `${vm.info.width}×${vm.info.height}` : "…"}</dd></div>
            </dl>
          </GlassCard>
        )}
        {file && (
          <GlassCard className="p-4">
            <p className="text-[13.5px] font-semibold">Thumbnail</p>
            <div className="mt-2 flex items-center gap-3">
              <div className="grid aspect-video w-32 shrink-0 place-items-center overflow-hidden rounded-xl bg-ink/90 text-white/50">
                {coverUrl || vm.frame?.url ? <img src={coverUrl ?? vm.frame!.url} alt="Thumbnail preview" className="h-full w-full object-cover" /> : <ImagePlus className="h-5 w-5" />}
              </div>
              <div className="flex min-w-0 flex-col items-start gap-2 text-[13px]">
                {vm.frame && !cover && <GlassButton size="sm" onClick={() => setCover(new File([vm.frame!.blob], "frame.jpg", { type: "image/jpeg" }))}>Use this frame</GlassButton>}
                <label className="cursor-pointer font-medium text-brand">Upload an image<input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => pickCover(e.target.files?.[0])} /></label>
                {cover && <button type="button" onClick={() => setCover(null)} className="text-muted">Remove cover</button>}
              </div>
            </div>
          </GlassCard>
        )}
        <p className="px-1 text-xs text-muted">Your file uploads when you save or publish in the last step, so leaving now won’t leave stray files behind. A video is optional for drafts.</p>
      </>
    );
  } else if (step === 1) {
    body = (
      <>
        <GlassTextarea rows={5} value={brief.about} maxLength={1200} onChange={(e) => setBrief({ ...brief, about: e.target.value })} placeholder="Tell AI about your video in 2–3 lines. Describe your topic, audience, and what makes it interesting..." />
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Niche" htmlFor="niche"><GlassInput id="niche" value={brief.niche} onChange={(e) => setBrief({ ...brief, niche: e.target.value })} placeholder="e.g. home cooking" /></Field>
          <Field label="Audience" htmlFor="aud"><GlassInput id="aud" value={brief.audience} onChange={(e) => setBrief({ ...brief, audience: e.target.value })} placeholder="e.g. beginners" /></Field>
          <Field label="Language" htmlFor="lang"><select id="lang" value={brief.language} onChange={(e) => setBrief({ ...brief, language: e.target.value })} className="glass h-12 w-full rounded-2xl px-4 text-[15px]">{LANGUAGES.map((l) => <option key={l}>{l}</option>)}</select></Field>
          <Field label="Keywords (optional)" htmlFor="kw"><GlassInput id="kw" value={brief.keywords} onChange={(e) => { setBrief({ ...brief, keywords: e.target.value }); setKeywords(e.target.value.split(",").map((k) => k.trim()).filter(Boolean)); }} placeholder="comma separated" /></Field>
        </div>
        {aiNotice}
        {aiReady && <GlassButton tone="green" size="lg" className="w-full" disabled={!briefReady || busy !== ""} onClick={async () => { await genTitles(); setStep(2); }}>{busy === "titles" ? "Generating…" : "Generate with AI ✦"}</GlassButton>}
        {aiReady && !briefReady && <p className="px-1 text-xs text-muted">Write at least a sentence about your video to enable AI.</p>}
      </>
    );
  } else if (step === 2) {
    body = (
      <>
        {aiNotice}
        {aiReady && <AiButton kind="titles" onClick={genTitles} label={options.length ? "Regenerate all 3" : "Generate 3 titles ✦"} again={options.length > 0} />}
        {options.map((o, i) => (
          <GlassCard key={i} className={cn("p-4 transition", selected === i && "ring-2 ring-brand")}>
            {editing === i ? (
              <div className="space-y-2">
                <GlassInput value={o.title} maxLength={100} onChange={(e) => { const t = e.target.value; setOptions(options.map((x, j) => (j === i ? { ...x, title: t } : x))); if (selected === i) setMainTitle(t); }} />
                <GlassButton size="sm" onClick={() => setEditing(null)}>Done</GlassButton>
              </div>
            ) : (
              <>
                <p className="text-[15px] font-semibold leading-snug">{o.title}</p>
                <p className="mt-1 text-[13px] text-muted">{o.why}</p>
                <div className="mt-3 flex gap-2">
                  <GlassButton size="sm" tone={selected === i ? "green" : "light"} onClick={() => { setSelected(i); setMainTitle(o.title); }}>{selected === i ? <><Check className="h-4 w-4" />Selected</> : "Select"}</GlassButton>
                  <GlassButton size="sm" onClick={() => setEditing(i)}><Pencil className="h-3.5 w-3.5" />Edit</GlassButton>
                </div>
              </>
            )}
          </GlassCard>
        ))}
        <Field label="Or write your own" htmlFor="mt" hint={`${mainTitle.length}/100`}>
          <GlassInput id="mt" value={mainTitle} maxLength={100} onChange={(e) => { setMainTitle(e.target.value); setSelected(null); }} placeholder="Your title" />
        </Field>
        <Seg value={sameTitle ? "same" : "custom"} onChange={(v) => setSameTitle(v === "same")} items={[{ v: "same", label: "Same title everywhere" }, { v: "custom", label: "Customize per platform" }]} />
        {!sameTitle && (
          <GlassCard className="space-y-3 p-4">
            {PLATFORM_KEYS.map((p) => (
              <Field key={p} label={p === "youtube" ? "YouTube title" : `${PLATFORMS[p].label} headline (first line of the post)`} htmlFor={`t-${p}`}>
                <GlassInput id={`t-${p}`} value={titles[p] ?? mainTitle} maxLength={100} onChange={(e) => setTitles({ ...titles, [p]: e.target.value })} />
              </Field>
            ))}
          </GlassCard>
        )}
        {sameTitle && <p className="px-1 text-xs text-muted">One title is used wherever titles exist. YouTube uses it as the video title; other platforms use captions.</p>}
      </>
    );
  } else if (step === 3) {
    body = (
      <>
        {!mainTitle && <Notice tone="warn">Choose a title in step 3 first.</Notice>}
        {aiNotice}
        {aiReady && <AiButton kind="copy" onClick={genCopy} label={copy.youtube.description ? "Regenerate" : "Generate for all platforms ✦"} again={!!copy.youtube.description} />}
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">{PLATFORM_KEYS.map((p) => <button key={p} type="button" aria-pressed={copyTab === p} onClick={() => setCopyTab(p)} className={cn("h-9 shrink-0 rounded-full px-4 text-[13px] font-medium", copyTab === p ? "glass-dark text-white" : "glass")}>{PLATFORMS[p].label}</button>)}</div>
        <GlassCard className="space-y-3 p-4">
          {COPY_FIELDS[copyTab].map((f) => (
            <Field key={f.name} label={f.label} htmlFor={`c-${f.name}`}>
              {f.multiline
                ? <GlassTextarea id={`c-${f.name}`} rows={6} value={copy[copyTab][f.name] ?? ""} onChange={(e) => setCopy({ ...copy, [copyTab]: { ...copy[copyTab], [f.name]: e.target.value } })} />
                : <GlassInput id={`c-${f.name}`} value={copy[copyTab][f.name] ?? ""} onChange={(e) => setCopy({ ...copy, [copyTab]: { ...copy[copyTab], [f.name]: e.target.value } })} />}
            </Field>
          ))}
        </GlassCard>
      </>
    );
  } else if (step === 4) {
    const groupsList: [string, string[]][] = [["Broad", groups.broad], ["Niche", groups.niche], ["Topic-specific", groups.topic], ["Your own", groups.custom]];
    body = (
      <>
        {aiNotice}
        {aiReady && <AiButton kind="tags" onClick={genTags} label={allTags.length ? "Regenerate" : "Generate hashtags and keywords ✦"} again={allTags.length > 0} />}
        {allTags.length > 0 && (
          <div className="flex flex-wrap gap-2">
            <GlassButton size="sm" onClick={() => setPicked(allTags)}>Select all</GlassButton>
            <GlassButton size="sm" onClick={() => setPicked([])}>Clear</GlassButton>
            <GlassButton size="sm" disabled={!picked.length} onClick={() => copyText(picked.join(" "))}><Copy className="h-3.5 w-3.5" />Copy {picked.length}</GlassButton>
          </div>
        )}
        {groupsList.filter(([, l]) => l.length).map(([name, list]) => (
          <GlassCard key={name} className="p-4"><p className="mb-2 text-[13px] font-semibold">{name}</p><div className="flex flex-wrap gap-2">{list.map((t) => <Chip key={t} label={t} on={picked.includes(t)} onToggle={() => setPicked((p) => (p.includes(t) ? p.filter((x) => x !== t) : [...p, t]))} onRemove={() => removeTag(t)} />)}</div></GlassCard>
        ))}
        <div className="flex gap-2"><GlassInput value={customTag} onChange={(e) => setCustomTag(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addTag(); } }} placeholder="Add your own hashtag" aria-label="Custom hashtag" /><GlassButton onClick={addTag}>Add</GlassButton></div>
        <GlassCard className="p-4">
          <p className="mb-2 text-[13px] font-semibold">Search keywords</p>
          <div className="flex flex-wrap gap-2">{keywords.length === 0 && <span className="text-xs text-muted">None yet.</span>}{keywords.map((k) => <Chip key={k} label={k} on={false} onToggle={() => {}} onRemove={() => setKeywords(keywords.filter((x) => x !== k))} />)}</div>
          <div className="mt-3 flex gap-2"><GlassInput value={customKw} onChange={(e) => setCustomKw(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addKw(); } }} placeholder="Add a keyword" aria-label="Custom keyword" /><GlassButton onClick={addKw}>Add</GlassButton></div>
        </GlassCard>
        <p className="px-1 text-xs text-muted">Suggestions come from AI and your input. They aren’t based on search-volume or trend data.</p>
      </>
    );
  } else if (step === 5) {
    body = (
      <>
        <p className="px-1 text-[13px] text-muted">Pick where this video should go. You can still save it as a draft for any platform.</p>
        {PLATFORM_KEYS.map((p) => {
          const on = platforms.includes(p), acct = connected.get(p), can_ = publishable(p);
          return (
            <button key={p} type="button" aria-pressed={on} onClick={() => setPlatforms(on ? platforms.filter((x) => x !== p) : [...platforms, p])}
              className={cn("glass flex w-full items-center gap-3 rounded-3xl p-4 text-left transition active:scale-[0.99]", on && "ring-2 ring-brand")}>
              <span className={cn("grid h-6 w-6 shrink-0 place-items-center rounded-full border", on ? "border-brand bg-brand text-white" : "border-line")}>{on && <Check className="h-4 w-4" />}</span>
              <span className="min-w-0 flex-1"><span className="block text-[15px] font-semibold">{PLATFORMS[p].label}</span>
                <span className="block truncate text-xs text-muted">{acct ? `Connected as ${acct}` : "Not connected"}{!can_ ? " · publishing not built yet" : ""}</span></span>
            </button>
          );
        })}
        {platforms.some((p) => !connected.has(p)) && <p className="px-1 text-[13px] text-amber-700">To publish, connect accounts in <Link to="/settings?tab=platforms" className="font-medium underline">Settings</Link>.</p>}
      </>
    );
  } else {
    const shown = platforms.length ? platforms : PLATFORM_KEYS.slice(0, 1);
    const tab = previewTab && shown.includes(previewTab) ? previewTab : shown[0];
    const meta = buildMeta()[tab];
    const issues = platforms.flatMap((p) => [!publishable(p) ? `${PLATFORMS[p].label} can’t be published yet (draft only).` : !connected.has(p) ? `${PLATFORMS[p].label} isn’t connected.` : ""]).filter(Boolean);
    body = (
      <>
        <GlassCard className="p-4"><p className="text-[16px] font-semibold leading-snug">{mainTitle || "No title yet"}</p><p className="mt-1 text-xs text-muted">{file ? `${file.name} · ${formatBytes(file.size)}` : "No video file attached"} · {platforms.length ? platforms.map((p) => PLATFORMS[p].label).join(", ") : "No platforms"}</p></GlassCard>
        {platforms.length > 0 && (
          <>
            <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">{platforms.map((p) => <button key={p} type="button" aria-pressed={tab === p} onClick={() => setPreviewTab(p)} className={cn("h-9 shrink-0 rounded-full px-4 text-[13px] font-medium", tab === p ? "glass-dark text-white" : "glass")}>{PLATFORMS[p].label}</button>)}</div>
            <GlassCard className="space-y-2 p-4 text-[13.5px]">
              {tab === "youtube" && <p className="font-semibold">{meta.title}</p>}
              <p className="whitespace-pre-wrap">{(tab === "youtube" ? meta.description : meta.caption) || <span className="text-muted">No text for this platform.</span>}</p>
              {(meta.tags || meta.hashtags) && <p className="text-sky-700">{meta.hashtags || meta.tags}</p>}
            </GlassCard>
          </>
        )}
        {issues.map((t) => <p key={t} className="px-1 text-[13px] text-amber-700">{t}</p>)}
        {can.publish && <Field label="Schedule for (optional)" htmlFor="at" hint="Leave empty to choose Publish now."><GlassInput id="at" type="datetime-local" value={scheduleAt} onChange={(e) => setScheduleAt(e.target.value)} /></Field>}
        {progress !== null && file && (
          <div role="progressbar" aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100} className="h-2.5 overflow-hidden rounded-full bg-line"><div className="h-full bg-brand transition-[width]" style={{ width: `${Math.round(progress * 100)}%` }} /></div>
        )}
        <div className="grid gap-2.5">
          <GlassButton size="lg" disabled={progress !== null} onClick={() => submit("draft")}>{progress !== null ? (file ? `Uploading ${Math.round(progress * 100)}%` : "Saving…") : "Save draft"}</GlassButton>
          {can.publish && <GlassButton size="lg" disabled={progress !== null || !scheduleAt} onClick={() => setConfirm("schedule")}>Schedule</GlassButton>}
          {can.publish && <GlassButton tone="green" size="lg" disabled={progress !== null} onClick={() => setConfirm("publish")}>Publish now</GlassButton>}
        </div>
      </>
    );
  }

  const last = step === STEPS.length - 1;
  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-5">
        <p className="text-xs font-medium text-muted">Step {step + 1} of {STEPS.length}</p>
        <h1 className="text-2xl font-semibold tracking-tight">{step === 1 ? "What’s your video about?" : STEPS[step]}</h1>
        <div className="mt-3 flex gap-1.5" aria-hidden>{STEPS.map((_, i) => <span key={i} className={cn("h-1 flex-1 rounded-full transition-colors", i <= step ? "bg-brand" : "bg-line")} />)}</div>
      </div>
      {aiError && <p role="alert" className="mb-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-2.5 text-[13px] text-red-700">{aiError}</p>}
      <div className="space-y-3">{body}</div>
      <div className="mt-6 flex gap-2.5">
        {step > 0 && <GlassButton size="lg" className="shrink-0" onClick={() => setStep(step - 1)} aria-label="Back"><ChevronLeft className="h-5 w-5" />Back</GlassButton>}
        {!last && <GlassButton tone="dark" size="lg" className="flex-1" disabled={step === 2 && !mainTitle.trim()} onClick={() => setStep(step + 1)}>{step === 1 && !aiReady ? "Continue without AI" : "Continue"}</GlassButton>}
      </div>

      <GlassModal open={confirm !== null} onClose={() => setConfirm(null)} title={confirm === "schedule" ? "Schedule this video?" : "Publish this video now?"}
        footer={<><GlassButton onClick={() => setConfirm(null)}>Cancel</GlassButton><GlassButton tone="green" onClick={() => submit(confirm!)}>{confirm === "schedule" ? "Schedule" : "Publish"}</GlassButton></>}>
        <p className="text-[13.5px] text-muted">“{mainTitle}” will go to {platforms.map((p) => PLATFORMS[p].label).join(", ") || "no platform"}{confirm === "schedule" && scheduleAt ? ` on ${new Date(scheduleAt).toLocaleString()}` : " as soon as it finishes uploading"}. You can cancel a queued post from the Publishing page.</p>
      </GlassModal>
    </div>
  );
}
