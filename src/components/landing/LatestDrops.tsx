import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { displayTitle, type Card } from "@/lib/cards";
import { ThumbImg } from "@/components/ThumbImg";

function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return reduced;
}

function cardSubtitle(card: Card) {
  return `${card.collection ?? card.team} · €${card.price}`;
}

function DropsHeader() {
  return (
    <div className="mb-10 flex flex-wrap items-end justify-between gap-6">
      <div>
        <div className="flex items-center gap-3">
          <i className="h-px w-[26px] bg-[#ff2d1a] shadow-[0_0_8px_rgba(255,45,26,.6)]" />
          <span className="font-mono text-[9.5px] uppercase tracking-[0.4em] text-[#9a9091]">
            New drops
          </span>
        </div>
        <h2 className="display-font mt-3.5 text-[clamp(28px,3.4vw,50px)] font-extrabold leading-none text-foreground">
          Latest drops
        </h2>
        <p className="mt-3.5 max-w-[52ch] text-[13px] leading-[1.75] text-[#9a9091]">
          Print, cut, surface and — on graded pieces — the serial number. Only what passes makes the
          catalogue.
        </p>
      </div>
      <Link
        to="/benfica"
        className="group font-mono inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.2em] text-[#9a9091] no-underline transition-colors duration-[400ms] hover:text-foreground"
      >
        View all
        <span className="transition-transform duration-[400ms] group-hover:translate-x-1">→</span>
      </Link>
    </div>
  );
}

function FanDeck({ cards }: { cards: Card[] }) {
  const [active, setActive] = useState<number | null>(null);
  const reduced = useReducedMotion();
  const mid = (cards.length - 1) / 2;
  const open = reduced || active !== null;
  const activeCard = active !== null ? cards[active] : null;

  return (
    <div className="hidden min-[900px]:block">
      <div
        className="relative mx-auto"
        style={{ width: "min(760px, 92vw)", height: 430, perspective: 1400 }}
        onPointerLeave={() => setActive(null)}
      >
        {cards.map((card, i) => {
          const off = i - mid;
          const spread = open ? 1.35 : 1;
          const rot = off * 7 * spread;
          const x = off * (open ? 126 : 96);
          const y = Math.abs(off) * (open ? 8 : 12);
          const isActive = i === active;
          const lift = isActive ? -26 : 0;
          const scale = isActive ? 1.06 : 1;
          const zIndex = isActive ? 20 : 10 - Math.abs(off);

          return (
            <Link
              key={card.id}
              to="/card/$slug"
              params={{ slug: card.slug }}
              className={`absolute left-1/2 top-0 block w-[238px] aspect-[3/4] overflow-hidden rounded-[9px] border bg-[#0e0c0d] outline-none ${
                isActive
                  ? "border-[rgba(255,45,26,.6)] shadow-[0_0_44px_rgba(255,45,26,.24),0_30px_70px_-20px_rgba(0,0,0,.95)]"
                  : "border-white/[0.12] shadow-[0_30px_70px_-24px_rgba(0,0,0,.95)]"
              }`}
              style={{
                zIndex,
                transformOrigin: "50% 120%",
                transform: `translateX(calc(-50% + ${x}px)) translateY(${y + lift}px) rotate(${rot}deg) scale(${scale})`,
                transitionProperty: "transform, box-shadow, border-color",
                transitionDuration: reduced ? "0ms" : "850ms, 600ms, 600ms",
                transitionTimingFunction: "cubic-bezier(.22,1,.36,1)",
              }}
              onPointerEnter={() => setActive(i)}
              onFocus={() => setActive(i)}
              onBlur={() => setActive((cur) => (cur === i ? null : cur))}
            >
              <ThumbImg
                src={card.image_url}
                alt={card.title}
                className={`h-full w-full ${card.orientation === "landscape" ? "object-contain" : "object-cover"} transition-opacity duration-500`}
                style={{ opacity: isActive ? 1 : 0.86 }}
              />
              <span
                className="font-mono absolute bottom-3 left-3 rounded-full border border-white/[0.12] bg-[rgba(4,3,4,.8)] px-2.5 py-1.5 text-[11px] backdrop-blur-sm transition-opacity duration-[400ms]"
                style={{ opacity: isActive ? 1 : 0 }}
              >
                €{card.price}
              </span>
            </Link>
          );
        })}
      </div>

      <div className="mt-3.5 min-h-[44px] text-center">
        <p className="text-[15px] font-semibold text-foreground">
          {activeCard ? displayTitle(activeCard.title) : "—"}
        </p>
        <p className="font-mono mt-1.5 text-[9.5px] uppercase tracking-[0.24em] text-[#6a6162]">
          {activeCard ? cardSubtitle(activeCard) : "Hover or focus a card"}
        </p>
      </div>
    </div>
  );
}

function MobileDropsRail({ cards }: { cards: Card[] }) {
  return (
    <div className="min-[900px]:hidden">
      <div className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-5">
        {cards.map((card) => (
          <Link
            key={card.id}
            to="/card/$slug"
            params={{ slug: card.slug }}
            className="group relative block aspect-[3/4] w-[220px] flex-none snap-start overflow-hidden rounded-lg border border-white/[0.12] bg-[#0e0c0d]"
          >
            {card.is_case_hit && (
              <span className="font-mono absolute left-2.5 top-2.5 z-10 rounded-full bg-[rgba(255,45,26,.92)] px-2.5 py-1 text-[7.5px] font-bold uppercase tracking-[0.22em] text-white shadow-[0_0_16px_rgba(255,45,26,.5)]">
                Case hit
              </span>
            )}
            <ThumbImg
              src={card.image_url}
              alt={card.title}
              className={`h-full w-full ${card.orientation === "landscape" ? "object-contain" : "object-cover"} opacity-90 transition-transform duration-[1100ms] [transition-timing-function:cubic-bezier(.22,1,.36,1)] group-active:scale-105`}
            />
            <span className="font-mono absolute right-2.5 top-2.5 rounded-full border border-white/[0.12] bg-[rgba(4,3,4,.78)] px-2.5 py-1.5 text-[11px] backdrop-blur-sm">
              €{card.price}
            </span>
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#040304] to-transparent p-3.5 pt-8">
              <p className="text-[13px] font-semibold leading-snug text-foreground">
                {displayTitle(card.title)}
              </p>
              <p className="font-mono mt-1 text-[9px] uppercase tracking-[0.22em] text-[#6a6162]">
                {card.collection ?? card.team}
              </p>
            </div>
          </Link>
        ))}
      </div>
      <p className="font-mono text-[9px] uppercase tracking-[0.3em] text-[#6a6162]">
        Swipe for more
      </p>
    </div>
  );
}

export function LatestDrops({ cards }: { cards: Card[] }) {
  const drops = [...cards].sort((a, b) => a.sort_order - b.sort_order).slice(0, 5);

  if (drops.length === 0) return null;

  return (
    <section className="relative z-[16] bg-[#040304] px-6 py-24 md:px-10 md:py-[110px]">
      <div className="mx-auto max-w-[1400px]">
        <DropsHeader />
        <FanDeck cards={drops} />
        <MobileDropsRail cards={drops} />
      </div>
    </section>
  );
}
