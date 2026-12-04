import { Link, Outlet, useLocation } from "react-router-dom";
import { ChevronLeft } from "lucide-react";
import Sidebar from "./Sidebar";
import Topbar from "./Topbar";
import GlassBottomNav from "@/components/glass/BottomNav";
import { useLocalState } from "@/hooks/use-local-state";
import { isStudioSubpage } from "@/lib/nav";
import { cn } from "@/lib/utils";

export default function AppShell() {
  const [collapsed, setCollapsed] = useLocalState("chq.sidebar.collapsed", false);
  const { pathname } = useLocation();
  return (
    <div className="min-h-screen bg-surface">
      <Sidebar collapsed={collapsed} onToggle={() => setCollapsed((c) => !c)} mobileOpen={false} onClose={() => {}} />
      <div className={cn("transition-[padding] duration-200", collapsed ? "lg:pl-[68px]" : "lg:pl-60")}>
        <Topbar onMenu={() => {}} />
        <main className="mx-auto max-w-[1200px] px-4 pb-[calc(7.5rem+env(safe-area-inset-bottom,0px))] pt-[calc(0.75rem+env(safe-area-inset-top,0px))] sm:px-6 lg:pb-10 lg:pt-6">
          {isStudioSubpage(pathname) && (
            <Link to="/studio" className="glass mb-3 inline-flex h-9 items-center gap-1 rounded-full pl-2 pr-3.5 text-[13px] font-medium lg:hidden">
              <ChevronLeft className="h-4 w-4" />Studio
            </Link>
          )}
          <div key={pathname} className="page-in"><Outlet /></div>
        </main>
      </div>
      <GlassBottomNav />
    </div>
  );
}
