import { useId, useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { Honeypot } from "@/components/Honeypot";
import { alertKeysFor, subscribeAlerts, type AlertKey } from "@/lib/alerts";
import type { Card } from "@/lib/cards";
import { HONEYPOT_FIELD } from "@/lib/formGuard";

/**
 * "Get alerts for": pills for the card's players, clubs and types. The visitor picks, gives an
 * email and ticks the consent box. Only the list is kept — the site sends nothing on its own.
 */
export function AlertSignup({ card }: { card: Card }) {
  const keys = alertKeysFor(card);
  const id = useId();
  const [picked, setPicked] = useState<AlertKey[]>([]);
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);
  const [code, setCode] = useState<string | null>(null);
  if (keys.length === 0) return null;

  const on = (k: AlertKey) => picked.some((p) => p.kind === k.kind && p.value === k.value);
  const toggle = (k: AlertKey) =>
    setPicked(
      on(k) ? picked.filter((p) => !(p.kind === k.kind && p.value === k.value)) : [...picked, k],
    );

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    if (!f.get("consent")) {
      setError("Tick the box so we know it's okay to email you.");
      return;
    }
    setState("sending");
    setError(null);
    try {
      setCode(
        await subscribeAlerts(
          String(f.get("email") ?? ""),
          picked,
          String(f.get(HONEYPOT_FIELD) ?? ""),
        ),
      );
      setState("sent");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setState("idle");
    }
  };

  return (
    <div className="alerts">
      <p className="micro font-mono">Get alerts for</p>
      <div className="loupe-row" role="group" aria-label="Alerts">
        {keys.map((k) => (
          <button
            key={`${k.kind}:${k.value}`}
            type="button"
            aria-pressed={on(k)}
            className={`loupe-pill${on(k) ? " badge-neon" : ""}`}
            onClick={() => toggle(k)}
            disabled={state === "sent"}
          >
            {k.label}
          </button>
        ))}
      </div>

      {state === "sent" ? (
        <p className="note" role="status">
          You&apos;re on the list. When something like this lands, we&apos;ll let you know. Changed
          your mind?{" "}
          <Link to="/alerts/unsubscribe" search={{ code: code ?? "" }} className="text-neon">
            Unsubscribe here
          </Link>{" "}
          — keep this link.
        </p>
      ) : (
        picked.length > 0 && (
          <form onSubmit={onSubmit} className="offer-form alerts-form">
            <label className="field">
              <span className="micro font-mono">Email</span>
              <input name="email" type="email" required maxLength={254} autoComplete="email" />
            </label>
            <label className="consent">
              <input type="checkbox" name="consent" value="yes" onChange={() => setError(null)} />
              <span>
                Email me when a card matching what I picked lands in the shop. My email is used for
                nothing else, and every alert has a link to stop them.
              </span>
            </label>
            <Honeypot id={`${id}-hp`} />
            {error && (
              <p role="alert" className="offer-error">
                {error}
              </p>
            )}
            <button type="submit" className="act" disabled={state === "sending"}>
              {state === "sending" ? "Saving…" : `Alert me (${picked.length})`}
            </button>
          </form>
        )
      )}
    </div>
  );
}
