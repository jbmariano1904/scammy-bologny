import { Link } from "@tanstack/react-router";
import { cardMarkers, sortCards, type Card } from "@/lib/cards";

export function TierCard({
  tier,
  cards,
  highlighted,
}: {
  tier: string;
  cards: Card[];
  highlighted: boolean;
}) {
  const sorted = sortCards(cards, "price-asc");
  const fromPrice = sorted[0]?.price ?? null;
  const guarantees = Array.from(
    new Map(cards.flatMap((c) => cardMarkers(c)).map((m) => [m.key, m.label])).values(),
  );

  return (
    <div
      className={`relative flex flex-col rounded-2xl p-6 sm:p-8 transition-all duration-500 ease-in-out ${
        highlighted
          ? "surface-card border border-[oklch(0.58_0.24_25/0.6)] shadow-[var(--glow-neon)] sm:-translate-y-6"
          : "surface-card"
      }`}
    >
      {highlighted && (
        <span className="absolute -top-3 left-1/2 -translate-x-1/2 badge-neon px-3 py-1 rounded-full text-[10px] uppercase tracking-[0.3em] display-font whitespace-nowrap">
          Top Tier
        </span>
      )}

      <p className="display-font text-xs uppercase tracking-[0.4em] text-neon mb-2">
        {cards.length} pack{cards.length === 1 ? "" : "s"} available
      </p>
      <h3 className="display-font text-2xl md:text-3xl font-extrabold tracking-[-0.02em] text-foreground mb-3">
        {tier}
      </h3>
      {fromPrice != null && (
        <p className="font-mono text-3xl font-bold text-foreground mb-5">from €{fromPrice}</p>
      )}

      {guarantees.length > 0 && (
        <ul className="space-y-2 mb-6">
          {guarantees.map((g) => (
            <li key={g} className="flex items-start gap-2 text-sm text-muted-foreground">
              <span className="text-neon mt-0.5">✦</span>
              <span>{g}</span>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-auto space-y-2 pt-2">
        {sorted.map((c) => (
          <Link
            key={c.id}
            to="/card/$slug"
            params={{ slug: c.slug }}
            className="flex items-center justify-between gap-3 rounded-md border border-border px-3 py-2.5 text-sm transition-colors duration-300 ease-in-out hover:border-[var(--neon)] hover:text-neon"
          >
            <span className="truncate">{c.title}</span>
            <span className="font-mono shrink-0">€{c.price}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
