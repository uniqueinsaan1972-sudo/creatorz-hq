import { Link } from "react-router-dom";
import { BarChart3, CalendarDays, Film, Image as ImageIcon, Lightbulb, MessageSquare, Send, Sparkles, Users, type LucideIcon } from "lucide-react";
import { useAuth } from "@/features/auth/AuthProvider";
import { useAiStatus } from "@/hooks/use-ai";
import { useDrafts } from "@/hooks/use-drafts";
import { useJobs } from "@/hooks/use-publishing";
import { cn } from "@/lib/utils";

interface Tile { to: string; title: string; meta: string; icon: LucideIcon; soon?: boolean }

export default function Studio() {
  const { workspace } = useAuth();
  const { data: videos } = useDrafts();
  const { data: jobs } = useJobs();
  const ai = useAiStatus();
  const queued = (jobs ?? []).filter((j) => j.status === "queued" || j.status === "processing").length;

  const tiles: Tile[] = [
    { to: "/calendar", title: "Content Calendar", meta: "Month, week and day views", icon: CalendarDays },
    { to: "/publishing", title: "Scheduled Posts", meta: queued ? `${queued} waiting to publish` : "Nothing waiting", icon: Send },
    { to: "/library", title: "Video Library", meta: `${videos?.length ?? 0} ${videos?.length === 1 ? "video" : "videos"}`, icon: Film },
    { to: "/ai", title: "AI Content Assistant", meta: ai.data === true ? "Ready" : "Needs server setup", icon: Sparkles },
    { to: "/thumbnails", title: "Thumbnail Studio", meta: "Editor coming soon", icon: ImageIcon, soon: true },
    { to: "/comments", title: "Comments Manager", meta: "Inbox coming soon", icon: MessageSquare, soon: true },
    { to: "/team", title: "Team Management", meta: "Invites coming soon", icon: Users, soon: true },
    { to: "/ideas", title: "Content Ideas", meta: "AI suggestions", icon: Lightbulb },
    { to: "/analytics", title: "Analytics", meta: "Views, growth, ranking", icon: BarChart3 },
  ];

  return (
    <div>
      <div className="mb-5"><h1 className="text-2xl font-semibold tracking-tight">Studio</h1><p className="text-[13.5px] text-muted">Everything for {workspace?.name ?? "your workspace"}, in one place.</p></div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {tiles.map((t) => {
          const Icon = t.icon;
          return (
            <Link key={t.to} to={t.to} className="glass group flex min-h-[132px] flex-col justify-between rounded-3xl p-4 transition active:scale-[0.98] hover:bg-white/90">
              <span className={cn("grid h-11 w-11 place-items-center rounded-2xl", t.soon ? "bg-ink/5 text-muted" : "bg-ink text-white")}><Icon className="h-5 w-5" /></span>
              <span><span className="block text-[14.5px] font-semibold leading-tight">{t.title}</span><span className="mt-0.5 block text-xs text-muted">{t.meta}</span></span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
