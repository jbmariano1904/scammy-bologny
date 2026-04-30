import { Link } from "@tanstack/react-router";
import { ExternalLink, Sparkles } from "lucide-react";
import { cardMarkers, cardTeams, hasCardTag, type Card, type CardMarkerTone, resolveImage } from "@/lib/cards";

const markerToneClasses: Record<CardMarkerTone, string> = {
  neon: "border-[oklch(0.58_0.24_25/0.45)] bg-[oklch(0.58_0.24_25/0.88)] text-white",
  cyan: "bg-cyan-500/90 text-black border-cyan-200/60",
  amber: "bg-amber-500/90 text-black border-amber-200/60",
  fuchsia: "bg-fuchsia-500/90 text-white border-fuchsia-200/60",
  lime: "bg-lime-400/90 text-black border-lime-100/60",
  rose: "bg-rose-500/90 text-white border-rose-200/60",
  violet: "bg-violet-500/90 text-white border-violet-200/60",
  blue: "bg-blue-500/90 text-white border-blue-200/60",
  emerald: "bg-emerald-500/90 text-black border-emerald-100/60",
  orange: "bg-orange-500/90 text-black border-orange-100/60",
  slate: "bg-slate-200/90 text-black border-slate-50/60",
};

export function CardItem({ card }: { card: Card }) {
  const markers = cardMarkers(card);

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
          {card.featured && (
            <span className="inline-flex items-center gap-1 px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider bg-[oklch(0.58_0.24_25)] text-white shadow-[0_0_12px_oklch(0.58_0.24_25/0.7)]">
              <Sparkles className="h-2.5 w-2.5" /> Featured
            </span>
          )}
          {card.is_new && (
            <span className="badge-neon px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider">
              New
            </span>
          )}
          {hasCardTag(card, "Rookie") && (
            <span className="px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider bg-amber-500/90 text-black">
              RC
            </span>
          )}
          {hasCardTag(card, "Autograph") && (
            <span className="px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider bg-fuchsia-500/90 text-white">
              Auto
            </span>
          )}
          {hasCardTag(card, "Patch") && (
            <span className="px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider bg-[oklch(0.58_0.24_25/0.9)] text-white">
              Patch
            </span>
          )}
          {card.is_case_hit && (
            <span className="px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider bg-cyan-500/90 text-black">
              Case Hit
            </span>
          )}
          {markers.map((marker) => (
            <span
              key={marker.key}
              className={`px-2 py-1 rounded border text-[10px] font-bold uppercase tracking-wider ${markerToneClasses[marker.tone]}`}
            >
              {marker.label}
            </span>
          ))}
        </div>
        <div className="absolute top-3 right-3 px-2 py-1 rounded bg-black/60 backdrop-blur border border-border opacity-0 group-hover:opacity-100 transition-opacity">
          <ExternalLink className="h-3 w-3 text-neon" />
        </div>
        <div className="absolute bottom-3 right-3 px-3 py-1.5 rounded-md bg-black/70 backdrop-blur border border-[oklch(0.58_0.24_25/0.3)]">
          <span className="text-sm font-bold text-neon">€{card.price}</span>
        </div>
      </div>
      <div className="p-4">
        <p className="text-[10px] uppercase tracking-widest text-muted-foreground mb-1 display-font">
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
