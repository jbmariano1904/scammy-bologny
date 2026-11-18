import { Link } from "@tanstack/react-router";
import { ExternalLink, Sparkles } from "lucide-react";
import { badgeToneClasses, cardBadges, cardTeams, type Card, squish } from "@/lib/cards";
import { ThumbImg } from "@/components/ThumbImg";
import { BundleToggle } from "@/components/BundleToggle";

const MAX_GRID_BADGES = 3;

/**
 * `variant="art"` is the TCG grid: bigger artwork, and the title/edition/price rise from the
 * base on hover instead of sitting in a static block below the image.
 */
export function CardItem({
  card,
  variant = "grid",
  yourClub = false,
}: {
  card: Card;
  variant?: "grid" | "art";
  /** The visitor's picked club ("My club"): a "Your club" badge leads, in the common tone. */
  yourClub?: boolean;
}) {
  const badges = [
    ...(yourClub ? [{ key: "your-club", label: "Your club", tier: "common" as const }] : []),
    ...cardBadges(card),
  ].slice(0, MAX_GRID_BADGES);
  const isArt = variant === "art";

  return (
    <div className="bundle-wrap">
      <Link
        to="/card/$slug"
        params={{ slug: card.slug }}
        className="group block surface-card rounded-xl overflow-hidden scan-line"
      >
        <div
          className={`relative overflow-hidden bg-[oklch(0.05_0.005_20)] ${isArt ? "aspect-[3/4.5]" : "aspect-[3/4]"}`}
        >
          <ThumbImg
            src={card.image_url}
            alt={squish(card.title)}
            loading="lazy"
            width={768}
            height={1024}
            className="h-full w-full object-contain transition-transform duration-700 ease-in-out group-hover:scale-110"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[oklch(0.05_0.005_20)] via-transparent to-transparent opacity-80" />
          <div className="absolute top-3 left-3 right-12 flex flex-wrap gap-2">
            {badges.map((badge) => (
              <span
                key={badge.key}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded border text-[10px] font-bold uppercase tracking-wider ${badgeToneClasses[badge.tier]}`}
              >
                {badge.key === "featured" && <Sparkles className="h-2.5 w-2.5" />}
                {badge.label}
              </span>
            ))}
          </div>
          <div className="absolute top-3 right-3 px-2 py-1 rounded bg-black/60 backdrop-blur border border-border opacity-0 group-hover:opacity-100 transition-opacity duration-300 ease-in-out">
            <ExternalLink className="h-3 w-3 text-neon" />
          </div>

          {isArt ? (
            <>
              <div className="absolute bottom-3 right-3 px-3 py-1.5 rounded-md bg-black/70 backdrop-blur border border-[oklch(0.58_0.24_25/0.3)] transition-opacity duration-300 ease-in-out group-hover:opacity-0">
                <span className="font-mono text-sm font-bold text-foreground">€{card.price}</span>
              </div>
              <div className="absolute inset-x-0 bottom-0 translate-y-full group-hover:translate-y-0 transition-transform duration-500 ease-in-out bg-gradient-to-t from-black/95 via-black/80 to-transparent px-4 pt-12 pb-4">
                <p className="text-[10px] uppercase tracking-[0.4em] text-muted-foreground mb-1 display-font">
                  {cardTeams(card).join(", ") || card.team}
                </p>
                <h3 className="font-semibold text-foreground group-hover:text-neon transition-colors duration-300 ease-in-out line-clamp-1">
                  {card.title}
                </h3>
                <div className="flex items-center justify-between mt-1.5">
                  {card.collection && (
                    <p className="text-xs text-muted-foreground truncate">{card.collection}</p>
                  )}
                  <span className="font-mono text-sm font-bold text-foreground shrink-0 ml-2">
                    €{card.price}
                  </span>
                </div>
              </div>
            </>
          ) : (
            <div className="absolute bottom-3 right-3 px-3 py-1.5 rounded-md bg-black/70 backdrop-blur border border-[oklch(0.58_0.24_25/0.3)]">
              <span className="font-mono text-sm font-bold text-foreground">€{card.price}</span>
            </div>
          )}
        </div>
        {!isArt && (
          <div className="p-4">
            <p className="text-[10px] uppercase tracking-[0.4em] text-muted-foreground mb-1 display-font">
              {cardTeams(card).join(", ") || card.team}
            </p>
            <h3 className="font-semibold text-foreground group-hover:text-neon transition-colors line-clamp-1">
              {card.title}
            </h3>
            {card.collection && (
              <p className="text-xs text-muted-foreground mt-1">{card.collection}</p>
            )}
          </div>
        )}
      </Link>
      <BundleToggle card={card} tile corner="tr2" />
    </div>
  );
}
