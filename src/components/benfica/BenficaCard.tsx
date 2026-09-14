import { Link } from "@tanstack/react-router";
import { cardBadges, resolveImage, type Card } from "@/lib/cards";

/** Literal port of `.cd` from entrega/prototipos/02-benfica-jogadores.html, level 2 (player panel). */
export function BenficaCard({ card }: { card: Card }) {
  const tag = cardBadges(card)[0]?.label;
  const setLine = [card.collection || card.subcategory, card.card_number]
    .filter(Boolean)
    .join(" · ");

  return (
    <Link to="/card/$slug" params={{ slug: card.slug }} className="benfica-cd">
      <div className="im">
        <img src={resolveImage(card.image_url)} alt="" loading="lazy" />
        {tag && <span className="tg">{tag}</span>}
      </div>
      <div className="cap">
        <span className="t">{card.title}</span>
        <span className="p font-mono">€{card.price}</span>
      </div>
      {setLine && <p className="s font-mono">{setLine}</p>}
    </Link>
  );
}
