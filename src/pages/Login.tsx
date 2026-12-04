import { forwardRef, useState, type InputHTMLAttributes } from "react";
import { Navigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { CheckCircle2, Eye, EyeOff, Link2, Layers, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { SetupRequired } from "@/components/layout/ProtectedRoute";
import { useAuth } from "@/features/auth/AuthProvider";
import { friendlyAuthError, getClient, supabaseConfigured } from "@/lib/supabase";
import { cn } from "@/lib/utils";

type Mode = "signin" | "signup" | "forgot";
const schema = z.object({
  name: z.string().max(60, "Keep your name under 60 characters").optional(),
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().optional(),
});
type Form = z.infer<typeof schema>;

export function strength(p: string) {
  let s = 0;
  if (p.length >= 8) s++;
  if (p.length >= 12) s++;
  if (/[A-Z]/.test(p) && /[a-z]/.test(p)) s++;
  if (/\d/.test(p) && /[^A-Za-z0-9]/.test(p)) s++;
  return Math.min(s, 4);
}
export const STRENGTH_LABEL = ["Too short", "Weak", "Okay", "Good", "Strong"];

export const PasswordInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { show: boolean; onToggle: () => void }>(
  ({ show, onToggle, ...p }, ref) => (
    <div className="relative">
      <Input ref={ref} type={show ? "text" : "password"} className="pr-10" {...p} />
      <button type="button" onClick={onToggle} aria-label={show ? "Hide password" : "Show password"} className="absolute right-1.5 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded text-muted hover:text-ink">
        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  ),
);
PasswordInput.displayName = "PasswordInput";

export function StrengthMeter({ value }: { value: string }) {
  const s = value ? strength(value) : -1;
  if (s < 0) return null;
  return (
    <div className="mt-2" aria-live="polite">
      <div className="flex gap-1">{[0, 1, 2, 3].map((i) => <span key={i} className={cn("h-1 flex-1 rounded-full", i < s ? (s < 2 ? "bg-red-400" : s < 3 ? "bg-amber-400" : "bg-brand") : "bg-line")} />)}</div>
      <p className="mt-1 text-xs text-muted">{STRENGTH_LABEL[s]}</p>
    </div>
  );
}

export default function Login() {
  const { session, loading } = useAuth();
  const [mode, setMode] = useState<Mode>("signin");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [needsConfirm, setNeedsConfirm] = useState(false);
  const [done, setDone] = useState<"" | "confirm" | "reset" | "resent">("");
  const { register, handleSubmit, watch, getValues, setError: setFieldError, formState: { errors, isSubmitting } } = useForm<Form>({ resolver: zodResolver(schema) });
  const password = watch("password") ?? "";

  if (!supabaseConfigured) return <SetupRequired />;
  if (session && !loading) return <Navigate to="/" replace />;

  const switchMode = (m: Mode) => { setMode(m); setError(""); setDone(""); setNeedsConfirm(false); };

  const onSubmit = handleSubmit(async (v) => {
    setError(""); setNeedsConfirm(false);
    const pw = v.password ?? "";
    if (mode !== "forgot") {
      if (!pw) return setFieldError("password", { message: "Enter your password" });
      if (mode === "signup" && pw.length < 8) return setFieldError("password", { message: "Use at least 8 characters" });
    }
    try {
      const sb = getClient();
      if (mode === "signin") {
        const { error } = await sb.auth.signInWithPassword({ email: v.email, password: pw });
        if (error) throw error;
      } else if (mode === "signup") {
        const { data, error } = await sb.auth.signUp({ email: v.email, password: pw, options: { data: { display_name: v.name?.trim() ?? "" }, emailRedirectTo: window.location.origin } });
        if (error) throw error;
        if (!data.session) setDone("confirm");
      } else {
        const { error } = await sb.auth.resetPasswordForEmail(v.email, { redirectTo: `${window.location.origin}/reset-password` });
        if (error) throw error;
        setDone("reset");
      }
    } catch (e) {
      const msg = friendlyAuthError(e);
      setError(msg);
      if (msg.startsWith("Confirm your email")) setNeedsConfirm(true);
    }
  });

  const resend = async () => {
    try {
      const { error } = await getClient().auth.resend({ type: "signup", email: getValues("email") });
      if (error) throw error;
      setError(""); setNeedsConfirm(false); setDone("resent");
    } catch (e) { setError(friendlyAuthError(e)); }
  };

  const title = mode === "signin" ? "Welcome back" : mode === "signup" ? "Create your account" : "Reset your password";
  const sub = mode === "signin" ? "Sign in to your workspace." : mode === "signup" ? "Start organizing your content in minutes." : "We’ll email you a link to choose a new password.";

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <aside className="hidden flex-col justify-between bg-ink p-10 text-white lg:flex">
        <div className="flex items-center gap-2.5"><span className="grid h-8 w-8 place-items-center rounded-md bg-brand font-semibold">C</span><span className="text-base font-semibold tracking-tight">Creator HQ</span></div>
        <div>
          <h2 className="max-w-md text-3xl font-semibold leading-tight tracking-tight">Upload once. Tailor it for every platform.</h2>
          <ul className="mt-8 space-y-5 text-[14px] text-white/70">
            <li className="flex gap-3"><Layers className="mt-0.5 h-5 w-5 shrink-0 text-brand" />One workspace for every video, draft and scheduled post.</li>
            <li className="flex gap-3"><Link2 className="mt-0.5 h-5 w-5 shrink-0 text-brand" />Separate titles, captions and hashtags for each platform.</li>
            <li className="flex gap-3"><ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-brand" />Official connections only. We never ask for your social media passwords.</li>
          </ul>
        </div>
        <p className="text-xs text-white/40">Creator HQ</p>
      </aside>

      <main className="grid place-items-center bg-white px-5 py-10">
        <div className="w-full max-w-sm">
          <div className="mb-6 flex items-center gap-2.5 lg:hidden"><span className="grid h-7 w-7 place-items-center rounded-md bg-brand text-[13px] font-semibold text-white">C</span><span className="text-[15px] font-semibold">Creator HQ</span></div>
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          <p className="mt-1 text-[13.5px] text-muted">{sub}</p>

          {done ? (
            <div className="mt-6 rounded-lg border border-line bg-surface p-4 text-[13.5px]">
              <CheckCircle2 className="mb-2 h-5 w-5 text-brand" />
              {done === "confirm" && <p><strong>Check your email.</strong> We sent a confirmation link to {getValues("email")}. Open it, then sign in.</p>}
              {done === "resent" && <p><strong>Sent again.</strong> Check your inbox (and spam) for the confirmation link.</p>}
              {done === "reset" && <p><strong>Check your email.</strong> If an account exists for {getValues("email")}, a reset link is on its way.</p>}
              <button type="button" className="mt-3 text-[13px] font-medium text-brand" onClick={() => switchMode("signin")}>Back to sign in</button>
            </div>
          ) : (
            <form onSubmit={onSubmit} noValidate className="mt-6 space-y-4">
              {mode === "signup" && <Field label="Name" htmlFor="name" error={errors.name?.message}><Input id="name" autoComplete="name" placeholder="Your name" {...register("name")} /></Field>}
              <Field label="Email" htmlFor="email" error={errors.email?.message}><Input id="email" type="email" autoComplete="email" placeholder="you@example.com" {...register("email")} /></Field>
              {mode !== "forgot" && (
                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label htmlFor="password" className="text-[13px] font-medium">Password</label>
                    {mode === "signin" && <button type="button" onClick={() => switchMode("forgot")} className="text-xs font-medium text-brand">Forgot password?</button>}
                  </div>
                  <PasswordInput id="password" show={show} onToggle={() => setShow((s) => !s)} autoComplete={mode === "signin" ? "current-password" : "new-password"} {...register("password")} />
                  {errors.password?.message && <p role="alert" className="mt-1 text-xs text-red-600">{errors.password.message}</p>}
                  {mode === "signup" && <StrengthMeter value={password} />}
                </div>
              )}
              {error && (
                <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-red-700">
                  {error}{needsConfirm && <button type="button" onClick={resend} className="ml-1 font-medium underline">Resend email</button>}
                </div>
              )}
              <Button type="submit" variant="primary" className="h-10 w-full" disabled={isSubmitting}>
                {isSubmitting ? "Please wait…" : mode === "signin" ? "Sign in" : mode === "signup" ? "Create account" : "Send reset link"}
              </Button>
              <p className="text-center text-[13px] text-muted">
                {mode === "signin" ? <>New here? <button type="button" className="font-medium text-ink" onClick={() => switchMode("signup")}>Create an account</button></>
                  : <>{mode === "signup" ? "Already have an account? " : "Remembered it? "}<button type="button" className="font-medium text-ink" onClick={() => switchMode("signin")}>Sign in</button></>}
              </p>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
