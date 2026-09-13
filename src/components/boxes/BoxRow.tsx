import { Link } from "@tanstack/react-router";
import { ArrowRight, Sparkles } from "lucide-react";
import { badgeToneClasses, cardBadges, resolveImage, type Card } from "@/lib/cards";

function OddsBar({ label, value }: { label: string; value: number | null }) {
  return (
    <div className="flex items-center gap-3">
      <span className="w-20 shrink-0 text-[10px] uppercase tracking-[0.3em] text-muted-foreground display-font">
        {label}
      </span>
      {value != null ? (
        <>
          <div className="flex-1 h-1.5 rounded-full bg-[oklch(0.2_0.01_20)] overflow-hidden">
            <div
              className="h-full rounded-full bg-[var(--gradient-neon)]"
              style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
            />
          </div>
          <span className="w-12 shrink-0 text-right font-mono text-xs text-foreground">
            {value}%
          </span>
        </>
      ) : (
        <span className="flex-1 text-xs text-muted-foreground/60 italic">Not published yet</span>
      )}
    </div>
  );
}

export function BoxRow({ card }: { card: Card }) {
  const badges = cardBadges(card).slice(0, 3);

  return (
    <Link
      to="/card/$slug"
      params={{ slug: card.slug }}
      className="group flex flex-col sm:flex-row gap-5 sm:items-center surface-card rounded-xl p-5 sm:p-6 transition-all duration-300 ease-in-out hover:border-[oklch(0.58_0.24_25/0.5)]"
    >
      <div className="relative aspect-square sm:w-[180px] sm:shrink-0 rounded-lg overflow-hidden bg-[oklch(0.05_0.005_20)]">
        <img
          src={resolveImage(card.image_url)}
          alt={card.title}
          loading="lazy"
          className="h-full w-full object-cover"
        />
        <div className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/25 to-transparent transition-transform duration-700 ease-in-out group-hover:translate-x-full" />
        {badges.length > 0 && (
          <div className="absolute top-2 left-2 flex flex-wrap gap-1.5">
            {badges.map((badge) => (
              <span
                key={badge.key}
                className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[9px] font-bold uppercase tracking-wider ${badgeToneClasses[badge.tier]}`}
              >
                {badge.key === "featured" && <Sparkles className="h-2 w-2" />}
                {badge.label}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="min-w-0 flex-1">
        <p className="text-[10px] uppercase tracking-[0.4em] text-muted-foreground mb-1 display-font">
          {card.collection || card.subcategory}
        </p>
        <h3 className="display-font text-xl md:text-2xl font-extrabold tracking-[-0.02em] text-foreground group-hover:text-neon transition-colors duration-300 ease-in-out">
          {card.title}
        </h3>
        {card.description && (
          <p className="mt-2 text-sm text-muted-foreground line-clamp-2 max-w-xl">
            {card.description}
          </p>
        )}
        <div className="mt-4 space-y-2 max-w-sm">
          <OddsBar label="Auto" value={card.odds_auto} />
          <OddsBar label="Numbered" value={card.odds_numbered} />
          <OddsBar label="Hits" value={card.odds_hits} />
        </div>
      </div>

      <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-3 pt-2 sm:pt-0 sm:shrink-0 sm:text-right">
        <span className="font-mono text-2xl font-bold text-foreground">€{card.price}</span>
        <span className="btn-neon px-5 py-2.5 rounded-md font-semibold text-sm inline-flex items-center gap-2 whitespace-nowrap">
          Buy{" "}
          <ArrowRight className="h-4 w-4 transition-transform duration-300 ease-in-out group-hover:translate-x-0.5" />
        </span>
      </div>
    </Link>
  );
}
