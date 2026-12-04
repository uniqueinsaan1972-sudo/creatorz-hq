import { Link } from "react-router-dom";
import { Check, Clock } from "lucide-react";
import PageHeader from "@/components/layout/PageHeader";
import { GlassButton, GlassCard, GlassInput } from "@/components/glass/primitives";
import { Field } from "@/components/ui/form";
import { Notice, Skeleton } from "@/components/ui/feedback";
import { useToast } from "@/components/ui/toast";
import { LANGUAGES, useAiStatus, useCreatorProfile } from "@/hooks/use-ai";

const NOW = [
  { t: "Video titles (3 options)", to: "/upload", note: "Upload, step 3" },
  { t: "Platform-specific descriptions", to: "/upload", note: "Upload, step 4" },
  { t: "Hashtags and keywords", to: "/upload", note: "Upload, step 5" },
  { t: "Content ideas", to: "/ideas", note: "Ideas tab" },
];
const LATER = ["Niche analysis", "Best publishing times from your own data", "Performance analysis of past videos", "AI thumbnail generation"];

export default function AIAssistant() {
  const toast = useToast();
  const ai = useAiStatus();
  const [p, setP] = useCreatorProfile();

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="AI Assistant" description="Your creator profile guides every suggestion. Generation runs on the server; your AI key is never in the browser." />
      <div className="mb-4">
        {ai.isLoading ? <Skeleton className="h-12 rounded-2xl" /> : ai.data === true
          ? <Notice>AI is connected. Suggestions use your profile below.</Notice>
          : <Notice tone="warn"><strong>AI isn’t set up.</strong> The workspace owner needs to add an ANTHROPIC_API_KEY secret to the server and deploy the ai-generate function. Until then nothing is generated.</Notice>}
      </div>
      <GlassCard className="space-y-4 p-5">
        <h2 className="text-[15px] font-semibold">Creator profile</h2>
        <Field label="Niche" htmlFor="niche"><GlassInput id="niche" value={p.niche} onChange={(e) => setP({ ...p, niche: e.target.value })} placeholder="e.g. home cooking" /></Field>
        <Field label="Target audience" htmlFor="aud"><GlassInput id="aud" value={p.audience} onChange={(e) => setP({ ...p, audience: e.target.value })} placeholder="e.g. beginners aged 18–30" /></Field>
        <Field label="Content category" htmlFor="cat"><GlassInput id="cat" value={p.category} onChange={(e) => setP({ ...p, category: e.target.value })} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Language" htmlFor="lang"><select id="lang" value={p.language} onChange={(e) => setP({ ...p, language: e.target.value })} className="glass h-12 w-full rounded-2xl px-4 text-[15px]">{LANGUAGES.map((l) => <option key={l}>{l}</option>)}</select></Field>
          <Field label="Style" htmlFor="style"><select id="style" value={p.style} onChange={(e) => setP({ ...p, style: e.target.value })} className="glass h-12 w-full rounded-2xl px-4 text-[15px]">{["Friendly", "Professional", "Humorous", "Educational"].map((l) => <option key={l}>{l}</option>)}</select></Field>
        </div>
        <p className="text-xs text-muted">Saved automatically on this device.</p>
        <GlassButton tone="dark" onClick={() => toast("Profile saved on this device")}>Done</GlassButton>
      </GlassCard>

      <h2 className="mb-2 mt-6 px-1 text-[15px] font-semibold">Available now</h2>
      <GlassCard className="divide-y divide-black/5 px-4">
        {NOW.map((n) => <Link key={n.t} to={n.to} className="flex items-center gap-3 py-3 text-[13.5px]"><Check className="h-4 w-4 text-brand" /><span className="flex-1 font-medium">{n.t}</span><span className="text-xs text-muted">{n.note}</span></Link>)}
      </GlassCard>
      <h2 className="mb-2 mt-6 px-1 text-[15px] font-semibold">Planned</h2>
      <GlassCard className="divide-y divide-black/5 px-4">
        {LATER.map((t) => <div key={t} className="flex items-center gap-3 py-3 text-[13.5px] text-muted"><Clock className="h-4 w-4" />{t}</div>)}
      </GlassCard>
    </div>
  );
}
