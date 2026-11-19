import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { zodValidator, fallback } from "@tanstack/zod-adapter";
import { z } from "zod";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { PageShell } from "@/components/PageShell";
import { supabase } from "@/integrations/supabase/client";
import { signOutAndClear } from "@/lib/account";

export const Route = createFileRoute("/reset-password")({
  // `for=account`: a collector's reset link (from /account/forgot-password), not the admin's.
  validateSearch: zodValidator(
    z.object({ for: fallback(z.enum(["admin", "account"]), "admin").default("admin") }),
  ),
  head: () => ({
    meta: [{ title: "Reset Password | Scammy Collectors" }, { name: "robots", content: "noindex" }],
  }),
  component: ResetPasswordPage,
});

const MIN_LENGTH = 8;

// The recovery link lands here with the session in the URL hash (#access_token=…&type=recovery,
// or #error=… when the link is expired or used). supabase-js consumes and clears that hash as
// soon as the client is first touched, so it is read once, when this module loads — before any
// component on the page reaches for the client.
const landingHash = typeof window !== "undefined" ? window.location.hash : "";

type State = "checking" | "ready" | "invalid";

/**
 * Only a session that came from a recovery link may set a new password here. An ordinary
 * signed-in session opening this URL directly gets "invalid" — changing the password from a
 * regular session is not what this page is for.
 */
function ResetPasswordPage() {
  const navigate = useNavigate();
  const forAccount = Route.useSearch().for === "account";
  const signInPath = forAccount ? "/account/sign-in" : "/auth";
  const [state, setState] = useState<State>("checking");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let mounted = true;
    const hash = new URLSearchParams(landingHash.replace(/^#/, ""));
    const cameFromRecoveryLink = hash.get("type") === "recovery";

    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (mounted && event === "PASSWORD_RECOVERY") setState("ready");
    });

    // getSession() waits for supabase-js to finish reading the URL, so by the time it resolves
    // the recovery session (if any) is in place.
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!mounted) return;
      if (hash.get("error") || !cameFromRecoveryLink || !session) {
        setState((s) => (s === "ready" ? s : "invalid"));
      } else {
        setState("ready");
      }
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const mismatch = confirm.length > 0 && password !== confirm;

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (password.length < MIN_LENGTH) {
      toast.error(`Use at least ${MIN_LENGTH} characters.`);
      return;
    }
    if (password !== confirm) {
      toast.error("The two passwords don't match.");
      return;
    }
    setSubmitting(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      // End the recovery session so /auth shows the sign-in form instead of bouncing to /admin,
      // and the new password is proven by signing in with it.
      await signOutAndClear();
      toast.success("Password updated. Sign in with the new one.");
      navigate({ to: signInPath });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PageShell>
      <section className="px-4 md:px-6 py-24 min-h-[80vh] flex items-center">
        <div className="admin-panel mx-auto w-full max-w-md p-8">
          <div className="mb-[14px] flex items-center gap-[11px]">
            <i className="h-px w-6 bg-[#ff2d1a] shadow-[0_0_9px_rgba(255,45,26,0.7)]" />
            <span className="text-[9px] uppercase tracking-[0.38em] text-[#968c8d]">
              {forAccount ? "Collectors" : "Restricted"}
            </span>
          </div>
          <h1 className="display-font mb-2 text-[clamp(22px,2.8vw,34px)] font-extrabold uppercase leading-[1.05] tracking-[-0.035em] text-foreground">
            New Password
          </h1>

          {state === "checking" && (
            <p className="flex items-center gap-2 text-[12.5px] text-[#968c8d]">
              <Loader2 className="h-4 w-4 animate-spin" /> Checking your reset link…
            </p>
          )}

          {state === "invalid" && (
            <>
              <p className="mb-6 text-[12.5px] leading-[1.8] text-[#968c8d]">
                This reset link is invalid or has expired. Ask for a new one from the sign-in page.
              </p>
              <Link to="/auth" className="admin-btn w-full justify-center">
                Back to sign in
              </Link>
            </>
          )}

          {state === "ready" && (
            <form onSubmit={onSubmit} className="mt-6 space-y-4">
              <div>
                <label className="admin-label font-mono" htmlFor="new-password">
                  New password
                </label>
                <input
                  id="new-password"
                  type="password"
                  required
                  minLength={MIN_LENGTH}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="admin-input"
                  autoComplete="new-password"
                />
              </div>
              <div>
                <label className="admin-label font-mono" htmlFor="confirm-password">
                  Repeat new password
                </label>
                <input
                  id="confirm-password"
                  type="password"
                  required
                  minLength={MIN_LENGTH}
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  className="admin-input"
                  autoComplete="new-password"
                  aria-invalid={mismatch}
                  aria-describedby={mismatch ? "confirm-hint" : undefined}
                />
                {mismatch && (
                  <p id="confirm-hint" className="mt-1.5 text-[11px] text-neon-bright">
                    Doesn't match yet.
                  </p>
                )}
              </div>
              <button type="submit" disabled={submitting} className="admin-btn w-full">
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                Save new password
              </button>
            </form>
          )}
        </div>
      </section>
    </PageShell>
  );
}
