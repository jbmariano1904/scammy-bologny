import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { lovable } from "@/integrations/lovable";
import { friendlyAuthError } from "@/lib/account";

/**
 * Google's own sign-in button. The mark is Google's artwork and has to keep its exact shape and
 * four colours, so it is inlined here instead of coming from an icon set; the theme is Google's
 * dark one, because the shop is permanently dark. "Continue with Google" is Google's label for a
 * button that both signs people in and creates the account, which is what it does here.
 */
export function GoogleSignInButton({ label = "Continue with Google" }: { label?: string }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onClick = async () => {
    setBusy(true);
    setError(null);
    const result = await lovable.auth.signInWithOAuth("google", {
      // A public same-origin page: the full-page flow leaves the site before the session is
      // written, so it must never come back to a protected route. This page already sends a
      // signed-in visitor on to /account.
      redirect_uri: `${window.location.origin}/account/sign-in`,
    });
    if (result.error) {
      setError(friendlyAuthError(result.error.message));
      setBusy(false);
      return;
    }
    // The browser is on its way to Google; nothing else to do here.
    if (result.redirected) return;
    navigate({ to: "/account" });
  };

  return (
    <div className="google-signin">
      <button type="button" onClick={onClick} disabled={busy} className="google-btn">
        <svg
          aria-hidden="true"
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          width="18"
          height="18"
        >
          <path
            fill="#4285F4"
            d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
          />
          <path
            fill="#34A853"
            d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
          />
          <path
            fill="#FBBC05"
            d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
          />
          <path
            fill="#EA4335"
            d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
          />
        </svg>
        <span>{busy ? "Opening Google…" : label}</span>
      </button>
      {error && (
        <p role="alert" className="offer-error">
          {error}
        </p>
      )}
    </div>
  );
}
