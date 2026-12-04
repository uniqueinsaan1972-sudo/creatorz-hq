import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Bell, CircleHelp, LogOut, User, Film, Image as ImageIcon, Menu as MenuIcon, Plus, Search, Send, Settings, UploadCloud } from "lucide-react";
import { Button, buttonClass } from "@/components/ui/button";
import { Menu, menuItem } from "@/components/ui/overlay";
import { useAuth } from "@/features/auth/AuthProvider";
import { Avatar } from "@/components/ui/avatar";

export default function Topbar({ onMenu }: { onMenu: () => void }) {
  const [q, setQ] = useState("");
  const navigate = useNavigate();
  const { user, role, profile, signOut } = useAuth();
  const who = profile?.displayName || user?.email?.split("@")[0] || "You";
  const initial = who[0].toUpperCase();
  const submit = (e: FormEvent) => {
    e.preventDefault();
    navigate(q.trim() ? `/library?q=${encodeURIComponent(q.trim())}` : "/library");
  };
  return (
    <header className="sticky top-0 z-20 hidden h-14 items-center gap-2 lg:flex border-b border-line bg-white/90 px-4 backdrop-blur sm:px-6">
      <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open menu" onClick={onMenu}><MenuIcon className="h-5 w-5" /></Button>
      <form onSubmit={submit} role="search" className="relative max-w-md flex-1">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
        <input value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search your videos" placeholder="Search your videos"
          className="h-9 w-full rounded-md border border-line bg-surface pl-8 pr-3 text-sm placeholder:text-muted focus:border-brand focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand/20" />
      </form>
      <div className="ml-auto flex items-center gap-1.5">
        <Menu width="w-56" trigger={({ toggle }) => (
          <Button variant="primary" onClick={toggle}><Plus className="h-4 w-4" /><span className="hidden sm:inline">Create</span></Button>
        )}>
          {(close) => (
            <div>
              <Link to="/upload" onClick={close} className={menuItem}><UploadCloud className="h-4 w-4 text-muted" />Upload a video</Link>
              <Link to="/publishing" onClick={close} className={menuItem}><Send className="h-4 w-4 text-muted" />Plan a post</Link>
              <Link to="/thumbnails" onClick={close} className={menuItem}><ImageIcon className="h-4 w-4 text-muted" />New thumbnail</Link>
              <Link to="/library" onClick={close} className={menuItem}><Film className="h-4 w-4 text-muted" />Open library</Link>
            </div>
          )}
        </Menu>
        <Menu width="w-72" trigger={({ toggle }) => <Button variant="ghost" size="icon" aria-label="Help" onClick={toggle}><CircleHelp className="h-[18px] w-[18px]" /></Button>}>
          {() => (
            <div className="space-y-2 p-2 text-[13px]">
              <p className="font-semibold">Getting started</p>
              <ol className="list-decimal space-y-1 pl-4 text-muted">
                <li>Open Content Studio and add a video.</li>
                <li>Write one set of details, then adjust per platform.</li>
                <li>Save it as a draft and find it in the Video Library.</li>
              </ol>
              <p className="text-xs text-muted">Publishing, analytics and AI turn on in later phases once accounts are connected.</p>
            </div>
          )}
        </Menu>
        <Menu width="w-72" trigger={({ toggle }) => <Button variant="ghost" size="icon" aria-label="Notifications" onClick={toggle}><Bell className="h-[18px] w-[18px]" /></Button>}>
          {() => (
            <div className="px-3 py-6 text-center">
              <Bell className="mx-auto h-5 w-5 text-muted" />
              <p className="mt-2 text-[13px] font-medium">No notifications</p>
              <p className="mt-0.5 text-xs text-muted">Publishing results and team activity will appear here.</p>
            </div>
          )}
        </Menu>
        <Menu width="w-60" trigger={({ toggle }) => (
          <button type="button" aria-label="Account menu" onClick={toggle} className="rounded-full"><Avatar url={profile?.avatarUrl} name={who} className="h-8 w-8 text-xs" /></button>
        )}>
          {(close) => (
            <div>
              <div className="px-2.5 py-2"><p className="truncate text-[13px] font-medium">{who}</p><p className="truncate text-xs text-muted">{user?.email}</p></div>
              <Link to="/settings?tab=profile" onClick={close} className={menuItem}><User className="h-4 w-4 text-muted" />Profile</Link>
              <Link to="/settings?tab=account" onClick={close} className={menuItem}><Settings className="h-4 w-4 text-muted" />Account settings</Link>
              <button type="button" onClick={() => { close(); void signOut(); }} className={menuItem}><LogOut className="h-4 w-4 text-muted" />Sign out</button>
            </div>
          )}
        </Menu>
      </div>
    </header>
  );
}
