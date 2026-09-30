import { Link } from "@tanstack/react-router";
import { displayTitle, cardMarkers, sortCards, type Card } from "@/lib/cards";

/**
 * Literal port of the `.tier` staircase from entrega/prototipos/03-football-tcg-boxes-mystery.html,
 * section D. Guarantees are real, computed from each pack's markers — the prototype's bullet
 * copy was just placeholder text for the mock.
 */
export function TierCard({
  tier,
  cards,
  step,
}: {
  tier: string;
  cards: Card[];
  /** Position in the staircase: "t1" (base), "t2" (raised), "t3" (tallest, highlighted). */
  step: "t1" | "t2" | "t3";
}) {
  const sorted = sortCards(cards, "price-asc");
  const fromPrice = sorted[0]?.price ?? null;
  // The tier's floor is the lowest guarantee among its packs — the one every buyer is covered
  // by. Packs without a value set simply don't count towards it.
  const guaranteedValues = cards
    .map((c) => c.guaranteed_value)
    .filter((v): v is number => v != null);
  const guaranteedValue = guaranteedValues.length > 0 ? Math.min(...guaranteedValues) : null;
  const guarantees = Array.from(
    new Map(cards.flatMap((c) => cardMarkers(c)).map((m) => [m.key, m.label])).values(),
  );

  return (
    <div className={`mystery-tier ${step !== "t1" ? step : ""}`}>
      <div className="glow" />
      <p className="lvl font-mono">
        {cards.length > 0
          ? `${cards.length} pack${cards.length === 1 ? "" : "s"} available`
          : "Coming soon"}
      </p>
      <h3 className="display-font">{tier}</h3>
      <p className="p display-font font-mono">{fromPrice != null ? `from €${fromPrice}` : "—"}</p>
      {/* Only shown when a pack in this tier actually carries a guaranteed value. */}
      {guaranteedValue != null && (
        <p className="floor-note font-mono">€{guaranteedValue} guaranteed minimum value</p>
      )}

      {guarantees.length > 0 ? (
        <ul>
          {guarantees.map((g) => (
            <li key={g}>
              <i />
              {g}
            </li>
          ))}
        </ul>
      ) : (
        <ul>
          <li>
            <i />
            Being curated — check back soon
          </li>
        </ul>
      )}

      {/* Every pack in the tier gets its own link — the tier must never be the only way in,
          or packs beyond the cheapest become unreachable. */}
      {sorted.length > 0 && (
        <div className="mystery-tier-packs">
          {sorted.map((c) => (
            <Link key={c.id} to="/card/$slug" params={{ slug: c.slug }}>
              <span className="nm">{displayTitle(c.title)}</span>
              <span className="pr font-mono">€{c.price}</span>
            </Link>
          ))}
        </div>
      )}

      {sorted[0] ? (
        <Link to="/card/$slug" params={{ slug: sorted[0].slug }} className="cta">
          Choose
        </Link>
      ) : (
        <span className="cta pointer-events-none opacity-40">Not available yet</span>
      )}
    </div>
  );
}
