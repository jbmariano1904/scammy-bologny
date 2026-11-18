import { Link } from "@tanstack/react-router";
import { useRef } from "react";
import { cardBadges, cardShortTitle, type Card } from "@/lib/cards";
import { ThumbImg } from "@/components/ThumbImg";
import { BundleToggle } from "@/components/BundleToggle";

/** Literal port of `.cd` from entrega/prototipos/02-benfica-jogadores.html, level 2 (player panel). */
export function BenficaCard({ card }: { card: Card }) {
  const tag = cardBadges(card)[0]?.label;
  const setLine = [card.collection || card.subcategory, card.card_number]
    .filter(Boolean)
    .join(" · ");
  const imgRef = useRef<HTMLImageElement>(null);

  return (
    <div className="bundle-wrap">
      <Link
        to="/card/$slug"
        params={{ slug: card.slug }}
        viewTransition
        // The name goes on only the clicked image: two elements sharing a view-transition-name
        // makes the browser skip the transition altogether. Nothing removes it because the whole
        // roster unmounts on navigation.
        onClick={() => imgRef.current?.classList.add("card-flight")}
        className="benfica-cd"
      >
        <div className="im">
          <ThumbImg ref={imgRef} src={card.image_url} alt="" loading="lazy" />
          {tag && <span className="tg">{tag}</span>}
        </div>
        <div className="cap">
          <span className="t">{cardShortTitle(card)}</span>
          <span className="p font-mono">€{card.price}</span>
        </div>
        {setLine && <p className="s font-mono">{setLine}</p>}
      </Link>
      <BundleToggle card={card} tile corner="tr" />
    </div>
  );
}
