import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, Flame } from "lucide-react";
import { type Card, resolveImage } from "@/lib/cards";

export function SoldTicker({ cards }: { cards: Card[] }) {
  // duplicate the list so the marquee scrolls seamlessly
  const items = [...cards, ...cards];
  const [paused, setPaused] = useState(false);

  // Reduced motion: pause animation
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (mq.matches) setPaused(true);
  }, []);

  if (cards.length === 0) return null;

  return (
    <section className="relative py-10 px-4 md:px-6 border-y border-border bg-[oklch(0.06_0.005_20)]">
      <div className="mx-auto max-w-7xl">
        <div className="flex items-center gap-3 mb-5">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[oklch(0.58_0.24_25/0.15)] border border-[oklch(0.58_0.24_25/0.4)]">
            <Flame className="h-3.5 w-3.5 text-neon" />
          </span>
          <p className="display-font text-xs uppercase tracking-[0.4em] text-neon">Recently sold</p>
          <span className="text-xs text-muted-foreground">live from our shelves</span>
          <Link
            to="/sold"
            className="group ml-auto inline-flex items-center gap-1.5 text-xs text-muted-foreground transition-colors duration-300 ease-in-out hover:text-neon"
          >
            View all
            <ArrowRight className="h-3.5 w-3.5 transition-transform duration-300 ease-in-out group-hover:translate-x-1" />
          </Link>
        </div>
      </div>

      <div
        className="relative overflow-hidden"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
      >
        <div
          className="flex gap-3 w-max"
          style={{
            animation: paused ? "none" : "ticker-scroll 40s linear infinite",
          }}
        >
          {items.map((c, i) => (
            <div
              key={`${c.id}-${i}`}
              className="relative flex items-center gap-3 surface-card rounded-lg pl-2 pr-4 py-2 min-w-[260px]"
            >
              <img
                src={resolveImage(c.image_url)}
                alt=""
                loading="lazy"
                className="h-12 w-9 object-cover rounded border border-border"
              />
              <div className="min-w-0 flex-1">
                <p className="text-[11px] uppercase tracking-[0.4em] text-muted-foreground display-font truncate">
                  {c.team || c.category}
                </p>
                <p className="text-sm font-semibold text-chrome-bright truncate">{c.title}</p>
              </div>
              <div className="text-right shrink-0">
                <p className="text-[10px] uppercase text-muted-foreground">Sold</p>
                <p className="font-mono text-sm font-bold text-neon">€{c.price}</p>
              </div>
              <span className="absolute -top-1.5 -right-1.5 inline-flex items-center justify-center text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-[oklch(0.58_0.24_25)] text-white shadow-[0_0_8px_oklch(0.58_0.24_25/0.6)]">
                Sold
              </span>
            </div>
          ))}
        </div>
        <div className="pointer-events-none absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-[oklch(0.06_0.005_20)] to-transparent" />
        <div className="pointer-events-none absolute inset-y-0 right-0 w-24 bg-gradient-to-l from-[oklch(0.06_0.005_20)] to-transparent" />
      </div>

      <style>{`
        @keyframes ticker-scroll {
          0% { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
      `}</style>
    </section>
  );
}
