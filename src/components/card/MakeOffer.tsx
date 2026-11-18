import { useId, useRef, useState, type FormEvent } from "react";
import { X } from "lucide-react";
import { Honeypot } from "@/components/Honeypot";
import { canOffer, type Card } from "@/lib/cards";
import { HONEYPOT_FIELD } from "@/lib/formGuard";
import { sendRequest } from "@/lib/requests";
import { useSiteSettings } from "@/lib/siteSettings";

const QUICK = [5, 10, 15, 20];

/**
 * "Make an offer": a slider that can't go under the shop's minimum (a share of the price set in
 * Site content), quick percentages, name and email. It files an `offer` request; the answer
 * comes by email, from a person.
 */
export function MakeOffer({ card }: { card: Card }) {
  const minPct = Math.min(100, Math.max(1, useSiteSettings().shop.offer_min_pct));
  const dialogRef = useRef<HTMLDialogElement>(null);
  const id = useId();
  const [pct, setPct] = useState(Math.max(minPct, 90));
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);
  if (!canOffer(card)) return null;

  const amount = Math.round((card.price * pct) / 100);
  const under = 100 - pct;

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setState("sending");
    setError(null);
    try {
      await sendRequest(
        {
          kind: "offer",
          name: String(f.get("name") ?? ""),
          email: String(f.get("email") ?? ""),
          data: { amount, price: card.price, pct },
          card_ids: [card.id],
        },
        String(f.get(HONEYPOT_FIELD) ?? ""),
      );
      setState("sent");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setState("idle");
    }
  };

  return (
    <>
      <button
        type="button"
        className="act offer-btn"
        onClick={() => dialogRef.current?.showModal()}
      >
        Make an offer
      </button>
      <dialog
        ref={dialogRef}
        className="card-fiche inspect-panel offer-panel"
        aria-labelledby={`${id}-t`}
        onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
      >
        <div className="inspect-body">
          <div className="inspect-head">
            <span id={`${id}-t`} className="display-font">
              Make an offer
            </span>
            <button type="button" aria-label="Close" onClick={() => dialogRef.current?.close()}>
              <X className="h-4 w-4" />
            </button>
          </div>

          {state === "sent" ? (
            <div className="offer-done" role="status">
              <p className="display-font">Offer received.</p>
              <p>
                €{amount} for this one, noted. We read every offer ourselves and the answer comes to
                your email — yes, no, or let&apos;s talk.
              </p>
            </div>
          ) : (
            <form onSubmit={onSubmit} className="offer-form">
              <label htmlFor={`${id}-r`} className="micro font-mono">
                Your offer
              </label>
              <div className="offer-amt">
                <span className="n font-mono">€{amount}</span>
                <span className="d font-mono">
                  {under === 0 ? "Asking price" : `${under}% under asking`}
                </span>
              </div>
              <input
                id={`${id}-r`}
                type="range"
                min={minPct}
                max={100}
                step={1}
                value={pct}
                onChange={(e) => setPct(Number(e.target.value))}
                aria-valuetext={`€${amount}, ${under}% under asking`}
              />
              <div className="loupe-row" role="group" aria-label="Quick offers">
                {QUICK.filter((q) => 100 - q >= minPct).map((q) => (
                  <button
                    key={q}
                    type="button"
                    aria-pressed={pct === 100 - q}
                    className={`loupe-pill${pct === 100 - q ? " badge-neon" : ""}`}
                    onClick={() => setPct(100 - q)}
                  >
                    −{q}%
                  </button>
                ))}
              </div>
              <p className="note">
                Asking €{card.price}. Offers start at {minPct}% — anything lower we&apos;d say no to
                anyway.
              </p>
              <label className="field">
                <span className="micro font-mono">Name</span>
                <input name="name" required maxLength={100} autoComplete="name" />
              </label>
              <label className="field">
                <span className="micro font-mono">Email for the answer</span>
                <input name="email" type="email" required maxLength={254} autoComplete="email" />
              </label>
              <Honeypot id={`${id}-hp`} />
              {error && (
                <p role="alert" className="offer-error">
                  {error}
                </p>
              )}
              <button type="submit" className="buy" disabled={state === "sending"}>
                {state === "sending" ? "Sending…" : "Send offer"}
              </button>
            </form>
          )}
        </div>
      </dialog>
    </>
  );
}
