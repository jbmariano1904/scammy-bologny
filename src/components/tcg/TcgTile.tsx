import { Link } from "@tanstack/react-router";
import { displayTitle, cardParallel, type Card } from "@/lib/cards";
import { ThumbImg } from "@/components/ThumbImg";

/**
 * Literal port of the `.ac` markup from entrega/prototipos/03-football-tcg-boxes-mystery.html,
 * section B — the art is the product, facts stay hidden until hover.
 */
export function TcgTile({ card }: { card: Card }) {
  const parallel = cardParallel(card);
  const subtitle = [card.collection, parallel].filter(Boolean).join(" · ");

  return (
    <Link to="/card/$slug" params={{ slug: card.slug }} className="tcg-ac">
      <span className="pr font-mono">€{card.price}</span>
      <div className={card.orientation === "landscape" ? "im is-landscape" : "im"}>
        <ThumbImg src={card.image_url} alt="" loading="lazy" />
      </div>
      <div className="slide">
        <p className="t">{displayTitle(card.title)}</p>
        {subtitle && <p className="s font-mono">{subtitle}</p>}
        <div className="rows">
          <div className="r">
            <span>Condition</span>
            <b>{card.condition || "New"}</b>
          </div>
          <div className="r">
            <span>Rarity</span>
            <b>{card.rarity || parallel || "—"}</b>
          </div>
          <div className="r">
            <span>Shipping</span>
            <b>Tracked</b>
          </div>
        </div>
      </div>
    </Link>
  );
}
