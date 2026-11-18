import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { AccountFrame } from "@/components/account/AccountFrame";
import { supabase } from "@/integrations/supabase/client";
import { accountUrl, friendlyAuthError, PASSWORD_MIN, useAccount } from "@/lib/account";

export const Route = createFileRoute("/account/sign-up")({
  head: () => ({
    meta: [
      { title: "Create an Account | Scammy Collectors" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: SignUpPage,
});

function SignUpPage() {
  const navigate = useNavigate();
  const { user, loading } = useAccount();
  const [state, setState] = useState<"idle" | "sending" | "check-inbox">("idle");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && user) navigate({ to: "/account" });
  }, [loading, user, navigate]);

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const password = String(f.get("password") ?? "");
    if (password.length < PASSWORD_MIN) {
      setError(`Use at least ${PASSWORD_MIN} characters.`);
      return;
    }
    if (password !== String(f.get("confirm") ?? "")) {
      setError("The two passwords don't match.");
      return;
    }
    setState("sending");
    setError(null);
    const { data, error: err } = await supabase.auth.signUp({
      email: String(f.get("email") ?? "").trim(),
      password,
      options: { emailRedirectTo: accountUrl("/account") },
    });
    if (err) {
      setError(friendlyAuthError(err.message));
      setState("idle");
      return;
    }
    // With email confirmation on there is no session yet: the link in the email finishes it.
    if (data.session) navigate({ to: "/account" });
    else setState("check-inbox");
  };

  if (state === "check-inbox") {
    return (
      <AccountFrame eyebrow="Almost there" title="Check your inbox">
        <p className="note" role="status">
          We sent you a link to confirm your email. Open it and you&apos;re in — then you make your
          collector card. Nothing there? Look in spam, or{" "}
          <Link to="/account/sign-in" className="text-neon">
            sign in
          </Link>{" "}
          to have it sent again.
        </p>
      </AccountFrame>
    );
  }

  return (
    <AccountFrame
      eyebrow="Collectors"
      title="Create an account"
      lead="Get your collector card. Cards you buy from us show up here, each with its own certificate."
    >
      <form onSubmit={onSubmit} className="offer-form">
        <label className="field">
          <span className="micro font-mono">Email</span>
          <input name="email" type="email" required autoComplete="email" maxLength={254} />
        </label>
        <label className="field">
          <span className="micro font-mono">Password (at least {PASSWORD_MIN} characters)</span>
          <input
            name="password"
            type="password"
            required
            minLength={PASSWORD_MIN}
            autoComplete="new-password"
          />
        </label>
        <label className="field">
          <span className="micro font-mono">Password again</span>
          <input
            name="confirm"
            type="password"
            required
            minLength={PASSWORD_MIN}
            autoComplete="new-password"
          />
        </label>
        {error && (
          <p role="alert" className="offer-error">
            {error}
          </p>
        )}
        <button type="submit" className="buy" disabled={state === "sending"}>
          {state === "sending" ? "Creating…" : "Create account"}
        </button>
      </form>
      <p className="account-links">
        <Link to="/account/sign-in">Already have one? Sign in</Link>
      </p>
    </AccountFrame>
  );
}
