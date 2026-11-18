import { useId, useRef, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Layers, X } from "lucide-react";
import { Honeypot } from "@/components/Honeypot";
import { ThumbImg } from "@/components/ThumbImg";
import { bundlePrice, canBundle, setBundle, useBundle } from "@/lib/bundle";
import { cardsQueryOptions, displayTitle, type Card } from "@/lib/cards";
import { HONEYPOT_FIELD } from "@/lib/formGuard";
import { sendRequest } from "@/lib/requests";
import { useSiteSettings } from "@/lib/siteSettings";

/**
 * The bundle's fixed button (only once something is in it) and its panel: the cards, the total,
 * the bundle price when the shop's discount is on, and "Ask for this bundle". Opening the panel
 * re-reads the catalogue and drops whatever stopped being available, with a note.
 */
export function BundleDock() {
  const ids = useBundle();
  const qc = useQueryClient();
  const { shop } = useSiteSettings();
  const { data: allCards = [] } = useQuery({ ...cardsQueryOptions(), enabled: ids.length > 0 });
  const dialogRef = useRef<HTMLDialogElement>(null);
  const id = useId();
  const [removed, setRemoved] = useState<string[]>([]);
  const [state, setState] = useState<"idle" | "checking" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);
  const [sentCount, setSentCount] = useState(0);

  if (ids.length === 0 && state !== "sent") return null;

  const byId = new Map(allCards.map((c) => [c.id, c]));
  const cards = ids.map((x) => byId.get(x)).filter((c): c is Card => !!c);
  const total = cards.reduce((sum, c) => sum + c.price, 0);
  const rule = {
    enabled: shop.bundle_discount_enabled,
    minCards: shop.bundle_min_cards,
    pct: shop.bundle_discount_pct,
  };
  const deal = bundlePrice(total, cards.length, rule);

  const openPanel = async () => {
    setState("checking");
    setError(null);
    setRemoved([]);
    dialogRef.current?.showModal();
    // Fresh catalogue: a card sold or hidden since it was added doesn't belong in the ask.
    const fresh = await qc.fetchQuery({ ...cardsQueryOptions(), staleTime: 0 }).catch(() => null);
    if (fresh) {
      const ok = new Map(fresh.filter(canBundle).map((c) => [c.id, c]));
      const gone = ids.filter((x) => !ok.has(x));
      if (gone.length) {
        setRemoved(gone.map((x) => (byId.get(x) ? displayTitle(byId.get(x)!.title) : "A card")));
        setBundle(ids.filter((x) => ok.has(x)));
      }
    }
    setState("idle");
  };

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setState("sending");
    setError(null);
    try {
      await sendRequest(
        {
          kind: "bundle",
          name: String(f.get("name") ?? ""),
          email: String(f.get("email") ?? ""),
          message: String(f.get("note") ?? ""),
          data: {
            total,
            ...(deal !== null ? { bundle_price: deal } : {}),
            prices: Object.fromEntries(cards.map((c) => [c.id, c.price])),
          },
          card_ids: cards.map((c) => c.id),
        },
        String(f.get(HONEYPOT_FIELD) ?? ""),
      );
      setSentCount(cards.length);
      setBundle([]);
      setState("sent");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setState("idle");
    }
  };

  return (
    <>
      {ids.length > 0 && (
        <button type="button" className="bundle-dock" onClick={openPanel}>
          <Layers className="h-4 w-4" />
          Bundle <span className="font-mono">{ids.length}</span>
        </button>
      )}
      <dialog
        ref={dialogRef}
        className="card-fiche inspect-panel bundle-panel"
        aria-labelledby={`${id}-t`}
        onClose={() => state === "sent" && setState("idle")}
        onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
      >
        <div className="inspect-body">
          <div className="inspect-head">
            <span id={`${id}-t`} className="display-font">
              Your bundle
            </span>
            <button type="button" aria-label="Close" onClick={() => dialogRef.current?.close()}>
              <X className="h-4 w-4" />
            </button>
          </div>

          {state === "sent" ? (
            <div className="offer-done" role="status">
              <p className="display-font">Bundle request received.</p>
              <p>
                {sentCount} card{sentCount === 1 ? "" : "s"}, one ask. We look at every bundle
                ourselves and the price comes to your email.
              </p>
            </div>
          ) : (
            <>
              {removed.length > 0 && (
                <p className="offer-error" role="alert">
                  No longer available, so we took {removed.length === 1 ? "it" : "them"} out:{" "}
                  {removed.join(", ")}.
                </p>
              )}
              {cards.length === 0 ? (
                <p className="note">
                  {state === "checking" ? "Checking the shelves…" : "Your bundle is empty."}
                </p>
              ) : (
                <>
                  <ul className="bundle-list">
                    {cards.map((c) => (
                      <li key={c.id}>
                        <ThumbImg src={c.image_url} alt="" loading="lazy" />
                        <span className="t">{displayTitle(c.title)}</span>
                        <span className="p font-mono">€{c.price}</span>
                        <button
                          type="button"
                          aria-label={`Remove ${displayTitle(c.title)}`}
                          onClick={() => setBundle(ids.filter((x) => x !== c.id))}
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                  <div className="stats">
                    <div>
                      <span className="k font-mono">Cards</span>
                      <span className="v font-mono">{cards.length}</span>
                    </div>
                    <div>
                      <span className="k font-mono">Lot total</span>
                      <span className={`v font-mono${deal !== null ? " struck" : ""}`}>
                        €{total}
                      </span>
                    </div>
                    {deal !== null && (
                      <div>
                        <span className="k font-mono">Bundle price</span>
                        <span className="v font-mono text-neon">€{deal}</span>
                      </div>
                    )}
                  </div>
                  {rule.enabled && deal === null && (
                    <p className="note">
                      {rule.minCards - cards.length} more for {rule.pct}% off the lot.
                    </p>
                  )}
                  <form onSubmit={onSubmit} className="offer-form">
                    <label className="field">
                      <span className="micro font-mono">Name</span>
                      <input name="name" required maxLength={100} autoComplete="name" />
                    </label>
                    <label className="field">
                      <span className="micro font-mono">Email for the answer</span>
                      <input
                        name="email"
                        type="email"
                        required
                        maxLength={254}
                        autoComplete="email"
                      />
                    </label>
                    <label className="field">
                      <span className="micro font-mono">Note (optional)</span>
                      <textarea name="note" rows={3} maxLength={5000} />
                    </label>
                    <Honeypot id={`${id}-hp`} />
                    {error && (
                      <p role="alert" className="offer-error">
                        {error}
                      </p>
                    )}
                    <button
                      type="submit"
                      className="buy"
                      disabled={state === "sending" || state === "checking"}
                    >
                      {state === "sending" ? "Sending…" : "Ask for this bundle"}
                    </button>
                  </form>
                </>
              )}
            </>
          )}
        </div>
      </dialog>
    </>
  );
}
