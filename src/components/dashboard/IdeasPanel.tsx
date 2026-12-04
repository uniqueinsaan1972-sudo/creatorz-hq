import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Lightbulb, RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/feedback";
import { GlassButton, GlassCard } from "@/components/glass/primitives";
import { useAuth } from "@/features/auth/AuthProvider";
import { useAiStatus, useCreatorProfile } from "@/hooks/use-ai";
import { useDrafts } from "@/hooks/use-drafts";
import { useVideoStats } from "@/hooks/use-analytics";
import { useLocalState } from "@/hooks/use-local-state";
import { errMsg } from "@/lib/supabase";
import { aiService, type Idea } from "@/services/ai";

// Shows AI ideas built from the creator's niche/audience and any real data we have. Never invents performance numbers.
export default function IdeasPanel({ limit = 3 }: { limit?: number }) {
  const { workspace, can } = useAuth();
  const navigate = useNavigate();
  const ai = useAiStatus();
  const [profile] = useCreatorProfile();
  const { data: videos } = useDrafts();
  const { data: stats } = useVideoStats();
  const [saved, setSaved] = useLocalState<{ ideas: Idea[]; at: string } | null>(`chq.ideas.${workspace?.id ?? "none"}`, null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const generate = async () => {
    setBusy(true); setError("");
    try {
      const r = await aiService.ideas(workspace!.id, {
        niche: profile.niche, audience: profile.audience, language: profile.language,
        recent: (videos ?? []).slice(0, 10).map((v) => v.title),
        top: (stats ?? []).slice(0, 5).map((s) => ({ title: s.publishing_jobs?.videos?.title ?? "", views: s.views })).filter((t) => t.title),
      });
      setSaved({ ideas: r.ideas, at: new Date().toISOString() });
    } catch (e) { setError(errMsg(e)); } finally { setBusy(false); }
  };

  if (ai.isLoading) return <Skeleton className="h-32 w-full rounded-3xl" />;
  if (ai.data !== true) {
    return <GlassCard className="p-5 text-[13.5px]"><p className="font-medium">AI suggestions aren’t set up</p><p className="mt-1 text-muted">The workspace owner needs to add an ANTHROPIC_API_KEY secret to the server. Nothing is generated until then.</p></GlassCard>;
  }
  if (!profile.niche.trim()) {
    return <GlassCard className="p-5 text-[13.5px]"><p className="font-medium">Tell us your niche first</p><p className="mt-1 text-muted">Ideas are based on your niche and audience. <Link to="/ai" className="font-medium text-brand">Set up your creator profile</Link>.</p></GlassCard>;
  }
  const ideas = (saved?.ideas ?? []).slice(0, limit);
  const basis = [`niche: ${profile.niche}`, `${videos?.length ?? 0} of your videos`, stats?.length ? "your real view counts" : "no performance data yet"].join(" · ");

  return (
    <div className="space-y-2.5">
      {ideas.length === 0 ? (
        <GlassCard className="p-5 text-center">
          <Lightbulb className="mx-auto h-6 w-6 text-brand" />
          <p className="mt-2 text-[13.5px] font-medium">Get video ideas for your channel</p>
          <p className="mt-0.5 text-xs text-muted">Based on {basis}</p>
          <GlassButton tone="green" className="mt-3" disabled={busy || !can.upload} onClick={generate}>{busy ? "Thinking…" : "Suggest ideas ✦"}</GlassButton>
        </GlassCard>
      ) : (
        <>
          {ideas.map((i) => (
            <GlassCard key={i.title} className="p-4">
              <div className="flex items-start justify-between gap-3"><p className="text-[14px] font-semibold leading-snug">{i.title}</p>{i.format && <Badge>{i.format}</Badge>}</div>
              <p className="mt-1 text-[13px] text-muted">{i.why}</p>
              <GlassButton size="sm" className="mt-3" onClick={() => navigate("/upload", { state: { idea: i.title } })}>Start this video</GlassButton>
            </GlassCard>
          ))}
          <div className="flex items-center justify-between px-1 text-xs text-muted">
            <span>Based on {basis}</span>
            <button type="button" disabled={busy} onClick={generate} className="inline-flex items-center gap-1 font-medium text-brand disabled:opacity-50"><RefreshCw className={`h-3.5 w-3.5 ${busy ? "animate-spin" : ""}`} />Refresh</button>
          </div>
        </>
      )}
      {error && <p role="alert" className="px-1 text-[13px] text-red-600">{error}</p>}
    </div>
  );
}
