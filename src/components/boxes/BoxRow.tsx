import { Link } from "@tanstack/react-router";
import { displayTitle, type Card } from "@/lib/cards";
import { ThumbImg } from "@/components/ThumbImg";

/** Renders "—" instead of a fabricated value when the stat hasn't been published yet. */
function Stat({ label, value }: { label: string; value: string | number | null }) {
  return (
    <div>
      <dt className="font-mono">{label}</dt>
      <dd className={value == null ? "font-mono" : undefined}>{value ?? "—"}</dd>
    </div>
  );
}

/**
 * Literal port of the `.box` markup from entrega/prototipos/03-football-tcg-boxes-mystery.html,
 * section C. The stat grid never invents a probability — a missing odds_* value renders "—",
 * the same neutral state the previous OddsBar component used.
 */
export function BoxRow({ card }: { card: Card }) {
  return (
    <Link to="/card/$slug" params={{ slug: card.slug }} className="boxes-row">
      <div className="boxes-art">
        <ThumbImg src={card.image_url} alt="" loading="lazy" />
        <span className="seal">Sealed</span>
      </div>

      <div className="boxes-info">
        <h3 className="display-font">{displayTitle(card.title)}</h3>
        {card.description && <p className="s font-mono">{card.description}</p>}
        <dl className="boxes-odds">
          <Stat
            label="Autos per box"
            value={card.odds_auto != null ? `${card.odds_auto}%` : null}
          />
          <Stat
            label="Numbered"
            value={card.odds_numbered != null ? `${card.odds_numbered}%` : null}
          />
          <Stat label="Hits" value={card.odds_hits != null ? `${card.odds_hits}%` : null} />
          <Stat label="Collection" value={card.collection || card.subcategory} />
        </dl>
      </div>

      <div className="boxes-buy">
        <p className="p display-font font-mono">€{card.price}</p>
        <span className="cta">Buy ↗</span>
      </div>
    </Link>
  );
}
