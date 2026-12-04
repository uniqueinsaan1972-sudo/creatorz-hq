import { NavLink, useLocation } from "react-router-dom";
import { House, LayoutGrid, Plus, Settings } from "lucide-react";
import { tabFor, type TabKey } from "@/lib/nav";
import { cn } from "@/lib/utils";

const TABS: { key: TabKey; to: string; label: string; icon: typeof House }[] = [
  { key: "home", to: "/", label: "Home", icon: House },
  { key: "studio", to: "/studio", label: "Studio", icon: LayoutGrid },
  { key: "upload", to: "/upload", label: "Upload", icon: Plus },
  { key: "settings", to: "/settings", label: "Settings", icon: Settings },
];

export function FloatingUploadButton({ active }: { active: boolean }) {
  return (
    <NavLink to="/upload" aria-label="Upload video" className="relative -mt-5 flex flex-col items-center justify-end">
      <span className={cn("grid h-14 w-14 place-items-center rounded-full bg-brand/95 text-white shadow-lg shadow-brand/30 ring-1 ring-white/30 backdrop-blur transition-transform active:scale-95", active && "ring-2 ring-white/60")}>
        <Plus className="h-7 w-7" strokeWidth={2.4} />
      </span>
      <span className={cn("mt-0.5 text-[10.5px] font-medium", active ? "text-white" : "text-white/60")}>Upload</span>
    </NavLink>
  );
}

export default function GlassBottomNav() {
  const { pathname } = useLocation();
  const tab = tabFor(pathname);
  const idx = TABS.findIndex((t) => t.key === tab);
  return (
    <nav aria-label="Main" className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-4 lg:hidden" style={{ paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 12px)" }}>
      <div className="glass-dark pointer-events-auto relative grid w-full max-w-sm grid-cols-4 items-end rounded-full p-1.5">
        <span aria-hidden className={cn("absolute bottom-1.5 left-1.5 top-1.5 rounded-full bg-white/[0.15] transition-transform duration-300 ease-out", tab === "upload" && "opacity-0")}
          style={{ width: "calc((100% - 0.75rem) / 4)", transform: `translateX(${Math.max(idx, 0) * 100}%)` }} />
        {TABS.map((t) => {
          if (t.key === "upload") return <FloatingUploadButton key={t.key} active={tab === "upload"} />;
          const Icon = t.icon;
          const on = tab === t.key;
          return (
            <NavLink key={t.key} to={t.to} aria-current={on ? "page" : undefined} className={cn("relative flex h-[52px] flex-col items-center justify-center gap-0.5 rounded-full transition-colors", on ? "text-white" : "text-white/60")}>
              <Icon className="h-[22px] w-[22px]" strokeWidth={on ? 2.2 : 1.8} />
              <span className="text-[10.5px] font-medium">{t.label}</span>
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}
