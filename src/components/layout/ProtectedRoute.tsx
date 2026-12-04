import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "@/features/auth/AuthProvider";
import { supabaseConfigError, supabaseConfigured } from "@/lib/supabase";
import { Skeleton } from "@/components/ui/feedback";
import { Button } from "@/components/ui/button";

export function SetupRequired() {
  return (
    <div className="mx-auto max-w-xl px-6 py-16">
      <h1 className="text-xl font-semibold">Connect your Supabase project</h1>
      <p className="mt-2 text-[13px] text-muted">Creator HQ needs a Supabase project for accounts, storage and publishing. Nothing is faked without it.</p>
      {supabaseConfigError && supabaseConfigError !== "missing" && (
        <p role="alert" className="mt-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-red-700">{supabaseConfigError}</p>
      )}
      <ol className="mt-4 list-decimal space-y-1.5 pl-5 text-[13px]">
        <li>Create a project at supabase.com.</li>
        <li>Copy <code>.env.example</code> to <code>.env</code> and fill in <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code>.</li>
        <li>Run the migrations in <code>supabase/migrations</code> (see README).</li>
        <li>Restart <code>npm run dev</code>.</li>
      </ol>
    </div>
  );
}

export default function ProtectedRoute() {
  const { session, loading, workspace, workspaceError, signOut } = useAuth();
  if (!supabaseConfigured) return <SetupRequired />;
  if (loading) return <div className="space-y-3 p-8"><Skeleton className="h-8 w-48" /><Skeleton className="h-40" /></div>;
  if (!session) return <Navigate to="/login" replace />;
  if (!workspace) {
    return (
      <div className="mx-auto max-w-md px-6 py-16 text-center">
        <p className="text-[13px] text-muted">{workspaceError ? `${workspaceError} If you just set up the database, run the repair script supabase/migrations/0006_backfill_workspaces.sql in the Supabase SQL editor.` : "Loading your workspace…"}</p>
        <Button className="mt-4" onClick={() => void signOut()}>Sign out</Button>
      </div>
    );
  }
  return <Outlet />;
}
