import { Link } from "@tanstack/react-router";
import { displayTitle, cardBadges, type Card } from "@/lib/cards";
import { ThumbImg } from "@/components/ThumbImg";
import { BundleToggle } from "@/components/BundleToggle";

/**
 * Literal port of the `.tile` markup from entrega/prototipos/03-football-tcg-boxes-mystery.html,
 * section A. No box, frame, or light surface — the card is the image on the dark background,
 * styled entirely by the `.football-tile*` rules in styles.css. See FluidBackground.tsx's header
 * comment for the same rule applied to the shader.
 */
export function FootballTile({ card, yourClub = false }: { card: Card; yourClub?: boolean }) {
  const tag = cardBadges(card)[0]?.label;

  return (
    <div className="bundle-wrap">
      <Link to="/card/$slug" params={{ slug: card.slug }} className="football-tile">
        <div className="im">
          <ThumbImg src={card.image_url} alt="" loading="lazy" />
          {tag && <span className="tg">{tag}</span>}
          {yourClub && <span className="tg yc">Your club</span>}
          <span className="pr font-mono">€{card.price}</span>
        </div>
        <div className="cap">
          <p className="t">{card.player || displayTitle(card.title)}</p>
          <p className="s font-mono">{card.collection || card.subcategory}</p>
        </div>
      </Link>
      <BundleToggle card={card} tile corner="tr" />
    </div>
  );
}
