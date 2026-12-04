import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";

export type Role = "owner" | "admin" | "editor" | "social_manager" | "viewer";
export interface Prefs { publish_results: boolean; upload_updates: boolean; analytics_updates: boolean; team_activity: boolean }
export const DEFAULT_PREFS: Prefs = { publish_results: true, upload_updates: true, analytics_updates: false, team_activity: true };
interface Workspace { id: string; name: string }
export interface Profile { displayName: string; username: string; bio: string; avatarPath: string | null; avatarUrl: string | null; prefs: Prefs }
interface AuthCtx {
  session: Session | null; user: User | null; workspace: Workspace | null; role: Role | null; profile: Profile | null;
  loading: boolean; workspaceError: string;
  can: { upload: boolean; publish: boolean; connect: boolean };
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
}
const Ctx = createContext<AuthCtx | null>(null);
export const useAuth = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error("useAuth must be used inside AuthProvider");
  return c;
};

export const ROLE_LABEL: Record<Role, string> = { owner: "Owner", admin: "Admin", editor: "Editor", social_manager: "Social Media Manager", viewer: "Viewer" };

async function loadWorkspace(userId: string): Promise<{ ws: Workspace; role: Role } | null> {
  if (!supabase) return null;
  for (let i = 0; i < 3; i++) { // the signup trigger may take a moment
    const { data } = await supabase.from("workspace_members").select("role, workspaces(id, name)").eq("user_id", userId).order("created_at").limit(1);
    const row = data?.[0] as unknown as { role: Role; workspaces: Workspace | Workspace[] | null } | undefined;
    const ws = Array.isArray(row?.workspaces) ? row?.workspaces[0] : row?.workspaces;
    if (row && ws) return { ws, role: row.role };
    await new Promise((r) => setTimeout(r, 700));
  }
  return null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [role, setRole] = useState<Role | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(Boolean(supabase));
  const [workspaceError, setWorkspaceError] = useState("");

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); if (!data.session) setLoading(false); });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => {
      setSession(s);
      if (!s) { setWorkspace(null); setRole(null); setProfile(null); setLoading(false); }
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const apply = useCallback(async (uid: string) => {
    if (!supabase) return;
    const [r, full] = await Promise.all([
      loadWorkspace(uid),
      supabase.from("profiles").select("display_name, notification_prefs, username, bio, avatar_path").eq("id", uid).maybeSingle(),
    ]);
    // Older databases may not have the newest columns yet: fall back so sign-in still works.
    const pr = full.error ? await supabase.from("profiles").select("display_name, notification_prefs").eq("id", uid).maybeSingle() : full;
    if (r) { setWorkspace(r.ws); setRole(r.role); setWorkspaceError(""); }
    else setWorkspaceError("We couldn’t find your workspace. Sign out and back in, or contact support.");
    const d = pr.data as { display_name: string; notification_prefs: Partial<Prefs> | null; username?: string | null; bio?: string | null; avatar_path?: string | null } | null;
    const avatarPath = d?.avatar_path ?? null;
    setProfile(d ? {
      displayName: d.display_name, username: d.username ?? "", bio: d.bio ?? "", avatarPath,
      avatarUrl: avatarPath ? supabase.storage.from("avatars").getPublicUrl(avatarPath).data.publicUrl : null,
      prefs: { ...DEFAULT_PREFS, ...(d.notification_prefs ?? {}) },
    } : null);
  }, []);

  const userId = session?.user.id;
  useEffect(() => {
    if (!userId) return;
    let live = true;
    setLoading(true);
    apply(userId).finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [userId, apply]);

  const value = useMemo<AuthCtx>(() => ({
    session, user: session?.user ?? null, workspace, role, profile, loading, workspaceError,
    can: {
      upload: !!role && role !== "viewer",
      publish: role === "owner" || role === "admin" || role === "social_manager",
      connect: role === "owner" || role === "admin",
    },
    signOut: async () => { await supabase?.auth.signOut(); },
    refresh: async () => { if (userId) await apply(userId); },
  }), [session, workspace, role, profile, loading, workspaceError, userId, apply]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
