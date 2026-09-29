import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { PageShell } from "@/components/PageShell";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [{ title: "Admin Login — Scammy Collectors" }, { name: "robots", content: "noindex" }],
  }),
  component: AuthPage,
});

/**
 * Admin sign-in only. There is exactly one account (the owner's) and sign-up is disabled in the
 * auth settings, so there is deliberately no way to create an account from here.
 */
function AuthPage() {
  const navigate = useNavigate();
  const { user, loading } = useAuth();
  const [mode, setMode] = useState<"signin" | "forgot">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [resetSent, setResetSent] = useState(false);

  if (!loading && user) {
    navigate({ to: "/admin" });
  }

  const handleSignIn = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      toast.success("Welcome back.");
      navigate({ to: "/admin" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgot = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      // Auth answers the same whether or not the address has an account, and so do we: the
      // confirmation below never says whether the email is registered. Only real failures
      // (network, rate limit) surface as an error.
      if (error) throw error;
      setResetSent(true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setSubmitting(false);
    }
  };

  const switchMode = (next: "signin" | "forgot") => {
    setMode(next);
    setResetSent(false);
    setPassword("");
  };

  return (
    <PageShell>
      <section className="px-4 md:px-6 py-24 min-h-[80vh] flex items-center">
        <div className="admin-panel mx-auto w-full max-w-md p-8">
          <div className="mb-[14px] flex items-center gap-[11px]">
            <i className="h-px w-6 bg-[#ff2d1a] shadow-[0_0_9px_rgba(255,45,26,0.7)]" />
            <span className="text-[9px] uppercase tracking-[0.38em] text-[#968c8d]">
              Restricted
            </span>
          </div>
          <h1 className="display-font mb-2 text-[clamp(22px,2.8vw,34px)] font-extrabold uppercase leading-[1.05] tracking-[-0.035em] text-foreground">
            {mode === "signin" ? "Admin Sign In" : "Reset Password"}
          </h1>
          <p className="mb-6 text-[12.5px] leading-[1.8] text-[#968c8d]">
            {mode === "signin"
              ? "Sign in to manage cards."
              : "Enter the admin email and we'll send a link to choose a new password."}
          </p>

          {mode === "signin" && (
            <form onSubmit={handleSignIn} className="space-y-4">
              <div>
                <label className="admin-label font-mono" htmlFor="auth-email">
                  Email
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="admin-input"
                  autoComplete="email"
                />
              </div>
              <div>
                <label className="admin-label font-mono" htmlFor="auth-password">
                  Password
                </label>
                <input
                  id="auth-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="admin-input"
                  autoComplete="current-password"
                />
              </div>
              <button type="submit" disabled={submitting} className="admin-btn w-full">
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                Sign In
              </button>
            </form>
          )}

          {mode === "forgot" &&
            (resetSent ? (
              <p role="status" className="text-[12.5px] leading-[1.8] text-[#c9c1c2]">
                If that email belongs to an account, a reset link is on its way. Check your inbox
                (and spam) — the link expires after a while.
              </p>
            ) : (
              <form onSubmit={handleForgot} className="space-y-4">
                <div>
                  <label className="admin-label font-mono" htmlFor="reset-email">
                    Email
                  </label>
                  <input
                    id="reset-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="admin-input"
                    autoComplete="email"
                  />
                </div>
                <button type="submit" disabled={submitting} className="admin-btn w-full">
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  Send reset link
                </button>
              </form>
            ))}

          <button
            type="button"
            onClick={() => switchMode(mode === "signin" ? "forgot" : "signin")}
            className="mt-6 w-full text-center text-[12px] text-[#968c8d] transition-colors duration-500 hover:text-foreground"
          >
            {mode === "signin" ? "Forgot password?" : "← Back to sign in"}
          </button>

          <Link
            to="/"
            className="mt-4 block text-center text-[10px] uppercase tracking-[0.2em] text-[#5f5657] transition-colors duration-500 hover:text-foreground"
          >
            ← Back to site
          </Link>
        </div>
      </section>
    </PageShell>
  );
}
