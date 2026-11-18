import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { AccountFrame } from "@/components/account/AccountFrame";
import { supabase } from "@/integrations/supabase/client";
import { accountUrl, friendlyAuthError } from "@/lib/account";

export const Route = createFileRoute("/account/forgot-password")({
  head: () => ({
    meta: [{ title: "Reset Password | Scammy Collectors" }, { name: "robots", content: "noindex" }],
  }),
  component: ForgotPasswordPage,
});

function ForgotPasswordPage() {
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setState("sending");
    setError(null);
    const { error: err } = await supabase.auth.resetPasswordForEmail(
      String(f.get("email") ?? "").trim(),
      { redirectTo: accountUrl("/reset-password?for=account") },
    );
    if (err) {
      setError(friendlyAuthError(err.message));
      setState("idle");
      return;
    }
    // Same answer whether or not the email has an account.
    setState("sent");
  };

  return (
    <AccountFrame
      eyebrow="Collectors"
      title="Reset password"
      lead="Enter your email and we'll send a link to choose a new password."
    >
      {state === "sent" ? (
        <p className="note" role="status">
          If that email has an account, the link is on its way. Check your inbox (and spam) — it
          expires after a while.
        </p>
      ) : (
        <form onSubmit={onSubmit} className="offer-form">
          <label className="field">
            <span className="micro font-mono">Email</span>
            <input name="email" type="email" required autoComplete="email" maxLength={254} />
          </label>
          {error && (
            <p role="alert" className="offer-error">
              {error}
            </p>
          )}
          <button type="submit" className="buy" disabled={state === "sending"}>
            {state === "sending" ? "Sending…" : "Send reset link"}
          </button>
        </form>
      )}
      <p className="account-links">
        <Link to="/account/sign-in">← Back to sign in</Link>
      </p>
    </AccountFrame>
  );
}
