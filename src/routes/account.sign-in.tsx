import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { AccountFrame } from "@/components/account/AccountFrame";
import { GoogleSignInButton } from "@/components/account/GoogleSignInButton";
import { supabase } from "@/integrations/supabase/client";
import { accountUrl, friendlyAuthError, useAccount } from "@/lib/account";

export const Route = createFileRoute("/account/sign-in")({
  head: () => ({
    meta: [{ title: "Sign In | Scammy Collectors" }, { name: "robots", content: "noindex" }],
  }),
  component: SignInPage,
});

function SignInPage() {
  const navigate = useNavigate();
  const { user, loading } = useAccount();
  const [state, setState] = useState<"idle" | "sending">("idle");
  const [error, setError] = useState<string | null>(null);
  const [unconfirmed, setUnconfirmed] = useState<string | null>(null);
  const [resent, setResent] = useState(false);

  useEffect(() => {
    if (!loading && user) navigate({ to: "/account" });
  }, [loading, user, navigate]);

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email") ?? "").trim();
    setState("sending");
    setError(null);
    setUnconfirmed(null);
    const { error: err } = await supabase.auth.signInWithPassword({
      email,
      password: String(f.get("password") ?? ""),
    });
    setState("idle");
    if (err) {
      if (err.message.toLowerCase().includes("email not confirmed")) setUnconfirmed(email);
      setError(friendlyAuthError(err.message));
      return;
    }
    navigate({ to: "/account" });
  };

  const resend = async () => {
    if (!unconfirmed) return;
    const { error: err } = await supabase.auth.resend({
      type: "signup",
      email: unconfirmed,
      options: { emailRedirectTo: accountUrl("/account") },
    });
    if (err) setError(friendlyAuthError(err.message));
    else setResent(true);
  };

  return (
    <AccountFrame
      eyebrow="Collectors"
      title="Sign in"
      lead="Your cards, your collector card, your vault."
    >
      <GoogleSignInButton />
      <p className="google-or">or use email</p>
      <form onSubmit={onSubmit} className="offer-form">
        <label className="field">
          <span className="micro font-mono">Email</span>
          <input name="email" type="email" required autoComplete="email" maxLength={254} />
        </label>
        <label className="field">
          <span className="micro font-mono">Password</span>
          <input name="password" type="password" required autoComplete="current-password" />
        </label>
        {error && (
          <p role="alert" className="offer-error">
            {error}
          </p>
        )}
        {unconfirmed &&
          (resent ? (
            <p className="note" role="status">
              Sent again. Check your inbox (and spam).
            </p>
          ) : (
            <button type="button" className="act" onClick={resend}>
              Send the confirmation email again
            </button>
          ))}
        <button type="submit" className="buy" disabled={state === "sending"}>
          {state === "sending" ? "Signing in…" : "Sign in"}
        </button>
      </form>
      <p className="account-links">
        <Link to="/account/forgot-password">Forgot your password?</Link>
        <span aria-hidden>·</span>
        <Link to="/account/sign-up">New here? Create an account</Link>
      </p>
    </AccountFrame>
  );
}
