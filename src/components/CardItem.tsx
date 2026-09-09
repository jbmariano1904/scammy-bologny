import { Link } from "@tanstack/react-router";
import { ExternalLink, Sparkles } from "lucide-react";
import { badgeToneClasses, cardBadges, cardTeams, resolveImage, type Card } from "@/lib/cards";

const MAX_GRID_BADGES = 3;

export function CardItem({ card }: { card: Card }) {
  const badges = cardBadges(card).slice(0, MAX_GRID_BADGES);

  return (
    <Link
      to="/card/$slug"
      params={{ slug: card.slug }}
      className="group block surface-card rounded-xl overflow-hidden scan-line"
    >
      <div className="relative aspect-[3/4] overflow-hidden bg-[oklch(0.05_0.005_20)]">
        <img
          src={resolveImage(card.image_url)}
          alt={card.title}
          loading="lazy"
          width={768}
          height={1024}
          className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-110"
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
        <div className="absolute top-3 right-3 px-2 py-1 rounded bg-black/60 backdrop-blur border border-border opacity-0 group-hover:opacity-100 transition-opacity">
          <ExternalLink className="h-3 w-3 text-neon" />
        </div>
        <div className="absolute bottom-3 right-3 px-3 py-1.5 rounded-md bg-black/70 backdrop-blur border border-[oklch(0.58_0.24_25/0.3)]">
          <span className="font-mono text-sm font-bold text-foreground">€{card.price}</span>
        </div>
      </div>
      <div className="p-4">
        <p className="text-[10px] uppercase tracking-[0.4em] text-muted-foreground mb-1 display-font">
          {cardTeams(card).join(", ") || card.team}
        </p>
        <h3 className="font-semibold text-foreground group-hover:text-neon transition-colors line-clamp-1">
          {card.title}
        </h3>
        {card.collection && <p className="text-xs text-muted-foreground mt-1">{card.collection}</p>}
      </div>
    </Link>
  );
}
