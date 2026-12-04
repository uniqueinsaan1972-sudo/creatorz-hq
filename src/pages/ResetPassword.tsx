import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button, buttonClass } from "@/components/ui/button";
import { Field } from "@/components/ui/form";
import { Skeleton } from "@/components/ui/feedback";
import { useToast } from "@/components/ui/toast";
import { useAuth } from "@/features/auth/AuthProvider";
import { friendlyAuthError, getClient } from "@/lib/supabase";
import { PasswordInput, StrengthMeter } from "@/pages/Login";

export default function ResetPassword() {
  const { session, loading } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [pw, setPw] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (pw.length < 8) return setError("Use at least 8 characters.");
    if (pw !== confirm) return setError("The two passwords don’t match.");
    setBusy(true); setError("");
    try {
      const { error } = await getClient().auth.updateUser({ password: pw });
      if (error) throw error;
      toast("Password updated");
      navigate("/", { replace: true });
    } catch (err) { setError(friendlyAuthError(err)); setBusy(false); }
  };

  return (
    <div className="grid min-h-screen place-items-center bg-surface px-4">
      <div className="w-full max-w-sm rounded-xl border border-line bg-white p-6">
        <h1 className="text-lg font-semibold">Choose a new password</h1>
        {loading ? <Skeleton className="mt-4 h-32" /> : !session ? (
          <div className="mt-3 text-[13.5px]">
            <p className="text-muted">This reset link is invalid or has expired.</p>
            <Link to="/login" className={buttonClass("primary", "md", "mt-4")}>Back to sign in</Link>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-4 space-y-4">
            <Field label="New password" htmlFor="pw"><PasswordInput id="pw" show={show} onToggle={() => setShow((s) => !s)} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" /><StrengthMeter value={pw} /></Field>
            <Field label="Confirm password" htmlFor="cf"><PasswordInput id="cf" show={show} onToggle={() => setShow((s) => !s)} value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" /></Field>
            {error && <p role="alert" className="text-[13px] text-red-600">{error}</p>}
            <Button type="submit" variant="primary" className="w-full" disabled={busy}>{busy ? "Saving…" : "Update password"}</Button>
          </form>
        )}
      </div>
    </div>
  );
}
