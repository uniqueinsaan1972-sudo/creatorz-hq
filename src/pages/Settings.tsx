import { useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import PageHeader from "@/components/layout/PageHeader";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Notice, Skeleton } from "@/components/ui/feedback";
import { Field, Input } from "@/components/ui/form";
import { Dialog, Tabs } from "@/components/ui/overlay";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/components/ui/toast";
import { ROLE_LABEL, useAuth, type Prefs } from "@/features/auth/AuthProvider";
import { useDisconnect, useSocialAccounts } from "@/hooks/use-social";
import { errMsg, friendlyAuthError, getClient } from "@/lib/supabase";
import { socialService } from "@/services/social";
import { formatDate } from "@/lib/utils";
import { PasswordInput, StrengthMeter } from "@/pages/Login";
import { PLATFORMS, PLATFORM_KEYS, type PlatformKey, type SocialAccount } from "@/types";

type Section = "profile" | "account" | "workspace" | "platforms" | "notifications" | "security";
const SECTIONS: Section[] = ["profile", "account", "workspace", "platforms", "notifications", "security"];
const CONNECT_ERRORS: Record<string, string> = {
  cancelled: "The connection was cancelled.", invalid_state: "That connection link expired. Try connecting again.",
  unsupported: "That platform can’t be connected yet.", failed: "The platform didn’t complete the connection. Try again.",
};

export default function Settings() {
  const [params, setParams] = useSearchParams();
  const toast = useToast();
  const qc = useQueryClient();
  const tab = params.get("tab") as Section | null;
  const returned = params.get("connected") || params.get("connect_error");
  const [section, setSection] = useState<Section>(returned ? "platforms" : tab && SECTIONS.includes(tab) ? tab : "profile");

  useEffect(() => {
    const ok = params.get("connected"), bad = params.get("connect_error");
    if (!ok && !bad) return;
    if (ok) { toast(`${PLATFORMS[ok as PlatformKey]?.label ?? "Platform"} connected`); qc.invalidateQueries({ queryKey: ["social"] }); }
    else toast(`${CONNECT_ERRORS[bad!] ?? "Couldn’t connect the platform."}${params.get("detail") ? ` (${params.get("detail")})` : ""}`, "error");
    setParams({}, { replace: true });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <PageHeader title="Settings" description="Manage your profile, workspace and connections." />
      <Tabs value={section} onChange={setSection} tabs={[
        { value: "profile", label: "Profile" }, { value: "account", label: "Account" }, { value: "workspace", label: "Workspace" },
        { value: "platforms", label: "Connected platforms" }, { value: "notifications", label: "Notifications" }, { value: "security", label: "Security" },
      ]} />
      <div className="mt-4 max-w-2xl">
        {section === "profile" && <ProfileSection />}
        {section === "account" && <AccountSection />}
        {section === "workspace" && <WorkspaceSection />}
        {section === "platforms" && <><PublerCard /><Platforms /></>}
        {section === "notifications" && <NotificationsSection />}
        {section === "security" && <SecuritySection />}
      </div>
    </>
  );
}

function ProfileSection() {
  const { user, profile, role, refresh } = useAuth();
  const toast = useToast();
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [bio, setBio] = useState("");
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  useEffect(() => { setName(profile?.displayName ?? ""); setUsername(profile?.username ?? ""); setBio(profile?.bio ?? ""); }, [profile?.displayName, profile?.username, profile?.bio]);
  const dirty = name.trim() !== (profile?.displayName ?? "") || username.trim().toLowerCase() !== (profile?.username ?? "") || bio.trim() !== (profile?.bio ?? "");
  const shown = profile?.displayName || user?.email?.split("@")[0] || "You";

  const save = async (e: FormEvent) => {
    e.preventDefault();
    const n = name.trim(), u = username.trim().toLowerCase(), b = bio.trim();
    if (!n || n.length > 60) return toast("Enter a name up to 60 characters.", "error");
    if (u && !/^[a-z0-9_]{3,30}$/.test(u)) return toast("Username: 3 to 30 letters, numbers or underscores.", "error");
    if (b.length > 160) return toast("Keep your bio under 160 characters.", "error");
    setBusy(true);
    try {
      const { error } = await getClient().from("profiles").update({ display_name: n, username: u || null, bio: b }).eq("id", user!.id);
      if (error) throw new Error(error.code === "23505" ? "That username is taken." : errMsg(error, "Couldn’t save. Make sure database migration 0008 is applied."));
      await refresh();
      toast("Profile saved");
    } catch (err) { toast(errMsg(err), "error"); } finally { setBusy(false); }
  };

  const pickAvatar = async (f?: File | null) => {
    if (!f) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(f.type)) return toast("Choose a JPG, PNG or WebP image.", "error");
    if (f.size > 2 * 1024 * 1024) return toast("Use an image under 2 MB.", "error");
    setUploading(true);
    try {
      const sb = getClient();
      const ext = f.type === "image/png" ? "png" : f.type === "image/webp" ? "webp" : "jpg";
      const path = `${user!.id}/avatar-${Date.now()}.${ext}`;
      const up = await sb.storage.from("avatars").upload(path, f, { contentType: f.type });
      if (up.error) throw up.error;
      const { error } = await sb.from("profiles").update({ avatar_path: path }).eq("id", user!.id);
      if (error) throw error;
      if (profile?.avatarPath) await sb.storage.from("avatars").remove([profile.avatarPath]);
      await refresh();
      toast("Photo updated");
    } catch (err) { toast(errMsg(err, "Couldn’t upload the photo. Make sure migration 0008 is applied."), "error"); } finally { setUploading(false); }
  };

  return (
    <Card>
      <CardHeader title="Profile" description="How you appear to teammates." />
      <CardBody>
        <div className="mb-5 flex items-center gap-4">
          <Avatar url={profile?.avatarUrl} name={shown} className="h-16 w-16 text-2xl" />
          <div className="min-w-0">
            <p className="truncate text-[15px] font-semibold">{shown}</p>
            <p className="truncate text-[13px] text-muted">{user?.email}</p>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              {role && <Badge tone="green">{ROLE_LABEL[role]}</Badge>}
              <label className={`cursor-pointer text-[13px] font-medium text-brand ${uploading ? "pointer-events-none opacity-50" : ""}`}>
                {uploading ? "Uploading…" : "Change photo"}
                <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => { void pickAvatar(e.target.files?.[0]); e.target.value = ""; }} />
              </label>
            </div>
          </div>
        </div>
        <form onSubmit={save} className="space-y-4">
          <Field label="Display name" htmlFor="dn"><Input id="dn" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} /></Field>
          <Field label="Username" htmlFor="un" hint="3 to 30 letters, numbers or underscores."><Input id="un" value={username} maxLength={30} autoCapitalize="none" onChange={(e) => setUsername(e.target.value)} placeholder="yourname" /></Field>
          <Field label="Bio" htmlFor="bio" hint={`${bio.length}/160`}><textarea id="bio" value={bio} maxLength={160} rows={3} onChange={(e) => setBio(e.target.value)} className="w-full rounded-xl border border-line bg-white/90 px-3 py-2 text-sm focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20" /></Field>
          <Button type="submit" variant="primary" disabled={!dirty || busy}>{busy ? "Saving…" : "Save changes"}</Button>
        </form>
      </CardBody>
    </Card>
  );
}

function AccountSection() {
  const { user } = useAuth();
  const toast = useToast();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);

  const change = async (e: FormEvent) => {
    e.preventDefault();
    const v = email.trim();
    if (!/^\S+@\S+\.\S+$/.test(v)) return toast("Enter a valid email address.", "error");
    if (v.toLowerCase() === user?.email?.toLowerCase()) return toast("That’s already your email.", "error");
    setBusy(true);
    try {
      const { error } = await getClient().auth.updateUser({ email: v }, { emailRedirectTo: `${window.location.origin}/settings?tab=account` });
      if (error) throw error;
      setEmail("");
      toast("Check your inbox to confirm the change. Your email updates after you confirm.");
    } catch (err) { toast(friendlyAuthError(err), "error"); } finally { setBusy(false); }
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader title="Email" description="Used to sign in and for account messages." />
        <CardBody className="space-y-4">
          <div><p className="text-xs text-muted">Current email</p><p className="text-[14px] font-medium">{user?.email}</p>
            {user?.new_email && <p className="mt-1 text-xs text-amber-700">Waiting for you to confirm {user.new_email}.</p>}</div>
          <form onSubmit={change} className="space-y-3">
            <Field label="New email" htmlFor="ne"><Input id="ne" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="new@example.com" /></Field>
            <Button type="submit" disabled={!email || busy}>{busy ? "Sending…" : "Change email"}</Button>
          </form>
        </CardBody>
      </Card>
      <Card>
        <CardHeader title="Account details" />
        <CardBody className="space-y-2 text-[13px]">
          <p className="flex justify-between"><span className="text-muted">Member since</span><span>{user?.created_at ? formatDate(user.created_at) : "—"}</span></p>
          <p className="flex justify-between"><span className="text-muted">Email confirmed</span><span>{user?.email_confirmed_at ? "Yes" : "No"}</span></p>
        </CardBody>
      </Card>
    </div>
  );
}

function WorkspaceSection() {
  const { workspace, role, can, refresh } = useAuth();
  const toast = useToast();
  const [name, setName] = useState(workspace?.name ?? "");
  const [busy, setBusy] = useState(false);
  const members = useQuery({
    queryKey: ["member-count", workspace?.id],
    enabled: !!workspace,
    queryFn: async () => {
      const { count, error } = await getClient().from("workspace_members").select("user_id", { count: "exact", head: true }).eq("workspace_id", workspace!.id);
      if (error) throw error;
      return count ?? 0;
    },
  });
  const dirty = name.trim() !== (workspace?.name ?? "");

  const save = async (e: FormEvent) => {
    e.preventDefault();
    const v = name.trim();
    if (!v || v.length > 80) return toast("Enter a workspace name up to 80 characters.", "error");
    setBusy(true);
    try {
      const { error } = await getClient().from("workspaces").update({ name: v }).eq("id", workspace!.id);
      if (error) throw error;
      await refresh();
      toast("Workspace renamed");
    } catch (err) { toast(errMsg(err), "error"); } finally { setBusy(false); }
  };

  return (
    <Card>
      <CardHeader title="Workspace" description="Videos, connections and publishing belong to a workspace." />
      <CardBody className="space-y-4">
        <form onSubmit={save} className="space-y-3">
          <Field label="Workspace name" htmlFor="wn" hint={can.connect ? undefined : "Only owners and admins can rename the workspace."}>
            <Input id="wn" value={name} maxLength={80} disabled={!can.connect} onChange={(e) => setName(e.target.value)} />
          </Field>
          {can.connect && <Button type="submit" variant="primary" disabled={!dirty || busy}>{busy ? "Saving…" : "Save name"}</Button>}
        </form>
        <div className="space-y-2 border-t border-line pt-4 text-[13px]">
          <p className="flex justify-between"><span className="text-muted">Your role</span><span>{role ? ROLE_LABEL[role] : "—"}</span></p>
          <p className="flex justify-between"><span className="text-muted">Members</span><span>{members.isLoading ? "…" : members.data ?? "—"}</span></p>
        </div>
        <Notice>Inviting teammates and changing roles arrives in Phase 8.</Notice>
      </CardBody>
    </Card>
  );
}

const PREF_ITEMS: { key: keyof Prefs; title: string; text: string }[] = [
  { key: "publish_results", title: "Publishing reminders", text: "Know when a scheduled post is about to go out, is published, or fails." },
  { key: "upload_updates", title: "Upload notifications", text: "Updates when your videos finish uploading." },
  { key: "analytics_updates", title: "Analytics updates", text: "Periodic summaries once analytics sync has data." },
  { key: "team_activity", title: "Team notifications", text: "Changes made by teammates in your workspace." },
];

function NotificationsSection() {
  const { user, profile, refresh } = useAuth();
  const toast = useToast();
  const [saving, setSaving] = useState<keyof Prefs | null>(null);
  if (!profile) return <Card><CardBody><Skeleton className="h-24" /></CardBody></Card>;

  const set = async (key: keyof Prefs, value: boolean) => {
    setSaving(key);
    try {
      const { error } = await getClient().from("profiles").update({ notification_prefs: { ...profile.prefs, [key]: value } }).eq("id", user!.id);
      if (error) throw error;
      await refresh();
    } catch (err) { toast(errMsg(err, "Couldn’t save. Make sure database migration 0005 is applied."), "error"); } finally { setSaving(null); }
  };

  return (
    <Card>
      <CardHeader title="Notifications" description="Your choices are saved to your account." />
      <ul className="divide-y divide-line">
        {PREF_ITEMS.map((i) => (
          <li key={i.key} className="flex items-center justify-between gap-4 px-4 py-3">
            <div><p className="text-[13.5px] font-medium">{i.title}</p><p className="text-xs text-muted">{i.text}</p></div>
            <Switch label={i.title} checked={profile.prefs[i.key]} disabled={saving === i.key} onChange={(v) => set(i.key, v)} />
          </li>
        ))}
      </ul>
      <div className="border-t border-line p-4"><Notice>Preferences are stored now. Emails and in-app alerts start once those features are built.</Notice></div>
    </Card>
  );
}

function SecuritySection() {
  const { user, signOut } = useAuth();
  const toast = useToast();
  const [pw, setPw] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [everywhere, setEverywhere] = useState(false);

  const change = async (e: FormEvent) => {
    e.preventDefault();
    if (pw.length < 8) return setError("Use at least 8 characters.");
    if (pw !== confirm) return setError("The two passwords don’t match.");
    setBusy(true); setError("");
    try {
      const { error } = await getClient().auth.updateUser({ password: pw });
      if (error) throw error;
      setPw(""); setConfirm("");
      toast("Password updated");
    } catch (err) { setError(friendlyAuthError(err)); } finally { setBusy(false); }
  };

  const signOutAll = async () => {
    try { await getClient().auth.signOut({ scope: "global" }); } catch (err) { toast(errMsg(err), "error"); }
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader title="Change password" />
        <CardBody>
          <form onSubmit={change} className="space-y-4">
            <Field label="New password" htmlFor="np"><PasswordInput id="np" show={show} onToggle={() => setShow((s) => !s)} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" /><StrengthMeter value={pw} /></Field>
            <Field label="Confirm new password" htmlFor="cp"><PasswordInput id="cp" show={show} onToggle={() => setShow((s) => !s)} value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" /></Field>
            {error && <p role="alert" className="text-[13px] text-red-600">{error}</p>}
            <Button type="submit" variant="primary" disabled={!pw || busy}>{busy ? "Updating…" : "Update password"}</Button>
          </form>
        </CardBody>
      </Card>
      <Card>
        <CardHeader title="Sessions" />
        <CardBody className="space-y-3">
          <p className="text-[13px]"><span className="text-muted">Last sign-in: </span>{user?.last_sign_in_at ? new Date(user.last_sign_in_at).toLocaleString() : "—"}</p>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => void signOut()}>Sign out</Button>
            <Button onClick={() => setEverywhere(true)}>Sign out on all devices</Button>
          </div>
        </CardBody>
      </Card>
      <Dialog open={everywhere} onClose={() => setEverywhere(false)} title="Sign out on all devices?"
        footer={<><Button onClick={() => setEverywhere(false)}>Cancel</Button><Button variant="danger" onClick={signOutAll}>Sign out everywhere</Button></>}>
        <p className="text-[13px] text-muted">You’ll be signed out here and on every other browser or device. You can sign back in anytime.</p>
      </Dialog>
    </div>
  );
}

function Platforms() {
  const { workspace, can } = useAuth();
  const toast = useToast();
  const { data, isLoading } = useSocialAccounts();
  const disconnect = useDisconnect();
  const [busy, setBusy] = useState<PlatformKey | null>(null);
  const [confirm, setConfirm] = useState<SocialAccount | null>(null);
  const byPlatform = new Map((data ?? []).map((a) => [a.platform, a]));

  const connect = async (k: PlatformKey) => {
    setBusy(k);
    try { await socialService.connect(workspace!.id, k); } // navigates away on success
    catch (e) { toast(errMsg(e), "error"); setBusy(null); }
  };
  const doDisconnect = async () => {
    if (!confirm) return;
    try { await disconnect.mutateAsync(confirm.id); toast("Disconnected. Queued posts for it were cancelled."); setConfirm(null); }
    catch (e) { toast(errMsg(e), "error"); }
  };

  return (
    <Card>
      <CardHeader title="Connected platforms" description="Official OAuth only. We never ask for your social media passwords." />
      {isLoading ? <CardBody className="space-y-2"><Skeleton className="h-14" /><Skeleton className="h-14" /></CardBody> : (
        <ul className="divide-y divide-line">
          {PLATFORM_KEYS.map((k) => {
            const a = byPlatform.get(k);
            return (
              <li key={k} className="px-4 py-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    {a?.avatar_url && <img src={a.avatar_url} alt="" className="h-8 w-8 rounded-full" />}
                    <div className="min-w-0"><p className="text-[13.5px] font-medium">{PLATFORMS[k].label}</p>
                      {a && <p className="truncate text-xs text-muted">{a.display_name} · connected {a.last_synced_at ? formatDate(a.last_synced_at) : ""}</p>}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    {a ? <Badge tone="green">Connected</Badge> : <Badge>Not connected</Badge>}
                    {can.connect && (a
                      ? <Button size="sm" onClick={() => setConfirm(a)}>Disconnect</Button>
                      : k === "tiktok" ? <span className="text-xs text-muted">Not built yet</span>
                      : <Button size="sm" variant="primary" disabled={busy === k} onClick={() => connect(k)}>{busy === k ? "Opening…" : "Connect"}</Button>)}
                  </div>
                </div>
                {!a && <p className="mt-1 text-xs text-muted">{k === "tiktok" ? "Not built yet. TikTok needs its own API approval (or the optional Publer route above)." : PLATFORMS[k].access}</p>}
                {a?.via === "publer" && <p className="mt-1 text-xs text-muted">Posts go through Publer.</p>}
              </li>
            );
          })}
        </ul>
      )}
      {!can.connect && <div className="border-t border-line p-4"><Notice>Only owners and admins can connect or disconnect platforms.</Notice></div>}
      <Dialog open={!!confirm} onClose={() => setConfirm(null)} title={`Disconnect ${confirm ? PLATFORMS[confirm.platform].label : ""}?`}
        footer={<><Button onClick={() => setConfirm(null)}>Cancel</Button><Button variant="danger" disabled={disconnect.isPending} onClick={doDisconnect}>Disconnect</Button></>}>
        <p className="text-[13px] text-muted">We’ll revoke access at the platform and delete the saved connection. Posts still queued for this account will be cancelled.</p>
      </Dialog>
    </Card>
  );
}

function PublerCard() {
  const { workspace, can } = useAuth();
  const toast = useToast();
  const qc = useQueryClient();
  const { data } = useSocialAccounts();
  const linked = (data ?? []).filter((a) => a.via === "publer");
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [choices, setChoices] = useState<{ id: string; name: string }[] | null>(null);

  const run = async (publerWorkspaceId?: string) => {
    setBusy(true);
    try {
      const r = await socialService.publerConnect(workspace!.id, key.trim(), publerWorkspaceId);
      if (r.needWorkspace) { setChoices(r.workspaces ?? []); return; }
      setChoices(null); setKey("");
      toast(`Publer connected: ${(r.connected ?? []).map((c) => c.platform).join(", ") || "no new accounts"}`);
      qc.invalidateQueries({ queryKey: ["social"] });
    } catch (e) { toast(errMsg(e), "error"); } finally { setBusy(false); }
  };
  const off = async () => {
    setBusy(true);
    try { await socialService.publerDisconnect(workspace!.id); toast("Publer disconnected."); qc.invalidateQueries({ queryKey: ["social"] }); qc.invalidateQueries({ queryKey: ["jobs"] }); }
    catch (e) { toast(errMsg(e), "error"); } finally { setBusy(false); }
  };

  return (
    <Card className="mb-4">
      <CardHeader title="Publer (optional, paid)" description="Only if you want TikTok now or to avoid Meta setup: connect accounts inside Publer, then paste your Publer API key. Needs a Publer Business plan." />
      <CardBody className="space-y-3">
        {linked.length > 0 && <p className="text-[13px]">Connected through Publer: {linked.map((a) => `${PLATFORMS[a.platform].label} (${a.display_name})`).join(", ")}</p>}
        {can.connect ? (
          <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); if (key.trim()) run(); }}>
            <Input type="password" autoComplete="off" placeholder="Publer API key" value={key} onChange={(e) => setKey(e.target.value)} />
            {choices && (
              <div className="flex flex-wrap gap-2">
                <span className="text-xs text-muted">Which Publer workspace?</span>
                {choices.map((c) => <Button key={c.id} size="sm" type="button" disabled={busy} onClick={() => run(c.id)}>{c.name}</Button>)}
              </div>
            )}
            <div className="flex gap-2">
              <Button type="submit" variant="primary" disabled={busy || !key.trim()}>{busy ? "Working…" : linked.length ? "Update key" : "Connect Publer"}</Button>
              {linked.length > 0 && <Button type="button" disabled={busy} onClick={off}>Disconnect Publer</Button>}
            </div>
            <p className="text-xs text-muted">Find the key in Publer under Settings, then Access and API. It is stored encrypted and never shown again.</p>
          </form>
        ) : <Notice>Only owners and admins can connect Publer.</Notice>}
      </CardBody>
    </Card>
  );
}
