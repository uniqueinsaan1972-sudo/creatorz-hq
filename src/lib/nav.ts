import {
  BarChart3, CalendarDays, Film, House, Image as ImageIcon, Lightbulb, MessageSquare, Plus, Send, Settings, Sparkles, LayoutGrid, Users,
  type LucideIcon,
} from "lucide-react";

export interface NavItem { to: string; label: string; icon: LucideIcon }

// Desktop sidebar. On phones the floating bottom bar replaces it (see GlassBottomNav).
export const NAV: NavItem[] = [
  { to: "/", label: "Home", icon: House },
  { to: "/studio", label: "Studio", icon: LayoutGrid },
  { to: "/upload", label: "Upload", icon: Plus },
  { to: "/library", label: "Video Library", icon: Film },
  { to: "/publishing", label: "Publishing", icon: Send },
  { to: "/calendar", label: "Calendar", icon: CalendarDays },
  { to: "/analytics", label: "Analytics", icon: BarChart3 },
  { to: "/ai", label: "AI Assistant", icon: Sparkles },
  { to: "/ideas", label: "Content Ideas", icon: Lightbulb },
  { to: "/comments", label: "Comments", icon: MessageSquare },
  { to: "/thumbnails", label: "Thumbnail Studio", icon: ImageIcon },
  { to: "/team", label: "Team", icon: Users },
  { to: "/settings", label: "Settings", icon: Settings },
];

export type TabKey = "home" | "studio" | "upload" | "settings";
export const tabFor = (pathname: string): TabKey =>
  pathname === "/" ? "home" : pathname.startsWith("/upload") ? "upload" : pathname.startsWith("/settings") ? "settings" : "studio";

export const isStudioSubpage = (pathname: string) => tabFor(pathname) === "studio" && pathname !== "/studio";
