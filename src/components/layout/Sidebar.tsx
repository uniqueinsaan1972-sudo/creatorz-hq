import { Link, NavLink } from "react-router-dom";
import { Check, ChevronsUpDown, PanelLeftClose, PanelLeftOpen, X } from "lucide-react";
import { NAV } from "@/lib/nav";
import { cn } from "@/lib/utils";
import { Menu, menuItem } from "@/components/ui/overlay";
import { ROLE_LABEL, useAuth } from "@/features/auth/AuthProvider";
import { Avatar } from "@/components/ui/avatar";

interface Props { collapsed: boolean; onToggle: () => void; mobileOpen: boolean; onClose: () => void }

export default function Sidebar({ collapsed, onToggle, mobileOpen, onClose }: Props) {
  const hide = collapsed && "lg:hidden";
  const { workspace, user, role, profile } = useAuth();
  const who = profile?.displayName || user?.email?.split("@")[0] || "You";
  const wsName = workspace?.name ?? "Workspace";
  return (
    <>
      <aside
        aria-label="Main navigation"
        className={cn(
          "fixed inset-y-0 left-0 z-40 hidden w-60 flex-col bg-ink text-white transition-all duration-200 lg:flex",
          collapsed ? "lg:w-[68px]" : "lg:w-60",
        )}
      >
        <div className="flex h-14 items-center justify-between px-4">
          <div className="flex items-center gap-2.5">
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md bg-brand text-[13px] font-semibold">C</span>
            <span className={cn("text-[15px] font-semibold tracking-tight", hide)}>Creator HQ</span>
          </div>
        </div>

        <div className="px-3 pb-2">
          <Menu align="left" width="w-60" trigger={({ toggle }) => (
            <button type="button" onClick={toggle} title="Workspace" className="flex w-full items-center gap-2.5 rounded-md border border-white/10 px-2.5 py-2 text-left hover:bg-white/5">
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded bg-white/10 text-xs font-medium">{wsName[0].toUpperCase()}</span>
              <span className={cn("min-w-0 flex-1 truncate text-[13px]", hide)}>{wsName}</span>
              <ChevronsUpDown className={cn("h-4 w-4 text-white/50", hide)} />
            </button>
          )}>
            {(close) => (
              <div>
                <button type="button" onClick={close} className={menuItem}><Check className="h-4 w-4 text-brand" />{wsName}</button>
                <p className="px-2.5 py-2 text-xs text-muted">Multiple workspaces and invitations arrive in Phase 8.</p>
              </div>
            )}
          </Menu>
        </div>

        <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-2">
          {NAV.map((n) => {
            const Icon = n.icon;
            return (
              <NavLink key={n.to} to={n.to} end={n.to === "/"} title={n.label}
                className={({ isActive }) => cn("relative flex items-center gap-3 rounded-md px-3 py-2 text-[13.5px] font-medium transition-colors", isActive ? "bg-white/10 text-white" : "text-white/60 hover:bg-white/5 hover:text-white")}>
                {({ isActive }) => (
                  <>
                    <span className={cn("absolute left-0 top-1/2 h-4 w-0.5 -translate-y-1/2 rounded-full bg-brand", isActive ? "opacity-100" : "opacity-0")} />
                    <Icon className="h-[18px] w-[18px] shrink-0" />
                    <span className={cn(hide)}>{n.label}</span>
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className="space-y-2 border-t border-white/10 p-3">
          <Link to="/settings?tab=account" title="Account settings" className="flex items-center gap-2.5 rounded-md bg-white/5 px-2.5 py-2 hover:bg-white/10">
            <Avatar url={profile?.avatarUrl} name={who} className="h-7 w-7 text-xs" />
            <span className={cn("min-w-0 text-xs", hide)}>
              <span className="block truncate font-medium text-white">{who}</span>
              <span className="block truncate text-white/50">{role ? ROLE_LABEL[role] : ""}</span>
            </span>
          </Link>
          <button type="button" onClick={onToggle} className="hidden w-full items-center gap-3 rounded-md px-3 py-2 text-[13px] text-white/60 hover:bg-white/5 hover:text-white lg:flex" aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}>
            {collapsed ? <PanelLeftOpen className="h-[18px] w-[18px]" /> : <PanelLeftClose className="h-[18px] w-[18px]" />}
            <span className={cn(hide)}>Collapse</span>
          </button>
        </div>
      </aside>
    </>
  );
}
