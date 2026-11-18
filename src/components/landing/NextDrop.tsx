import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { SectionHeader } from "@/components/SectionHeader";
import { ThumbImg } from "@/components/ThumbImg";
import { availableCards, cardsQueryOptions, type Card } from "@/lib/cards";
import { msUntilDrop, upcomingDropQueryOptions, type UpcomingDrop } from "@/lib/drops";

const MAX_TILES = 8;
const pad = (n: number) => String(n).padStart(2, "0");

/**
 * "Next drop": the name, a countdown on the server's clock, and one locked tile per card (up to
 * eight, then "+N"). The cards themselves aren't in the browser until the time comes — at zero
 * the page asks for the cards again and the tiles unlock in a cascade. No drop scheduled: no
 * section.
 */
export function NextDrop() {
  const qc = useQueryClient();
  const { data: upcoming } = useQuery(upcomingDropQueryOptions());
  const { data: allCards = [] } = useQuery(cardsQueryOptions());
  // Latched: once a drop is on screen it stays this drop (through the unlock) until a reload.
  const [drop, setDrop] = useState<UpcomingDrop | null>(null);
  const [left, setLeft] = useState(0);
  const [open, setOpen] = useState(false);
  const unlocking = useRef(false);

  useEffect(() => {
    if (upcoming && !drop) {
      setDrop(upcoming);
      setLeft(msUntilDrop(upcoming));
    }
  }, [upcoming, drop]);

  const released: Card[] = drop
    ? availableCards(allCards).filter((c) => c.drop_at && Date.parse(c.drop_at) === drop.at)
    : [];
  const hasReleased = released.length > 0;

  useEffect(() => {
    if (!drop || open) return;
    const timer = setInterval(() => {
      const ms = msUntilDrop(drop);
      setLeft(ms);
      if (ms > 0 || unlocking.current) return;
      unlocking.current = true;
      // Ask for the cards again; the database only releases them once its own clock agrees,
      // so try a few times around the boundary rather than trusting a single request.
      (async () => {
        for (let attempt = 0; attempt < 6; attempt++) {
          await new Promise((r) => setTimeout(r, attempt === 0 ? 600 : 2000));
          await qc.invalidateQueries({ queryKey: ["cards"] });
          const cards = qc.getQueryData(cardsQueryOptions().queryKey) ?? [];
          if (cards.some((c) => c.drop_at && Date.parse(c.drop_at) === drop.at)) break;
        }
        setOpen(true);
      })();
    }, 250);
    return () => clearInterval(timer);
  }, [drop, open, qc]);

  if (!drop) return null;

  const live = open && hasReleased;
  const secs = Math.max(0, Math.ceil(left / 1000));
  const cells = [
    { n: Math.floor(secs / 86400), l: "Days" },
    { n: Math.floor(secs / 3600) % 24, l: "Hrs" },
    { n: Math.floor(secs / 60) % 60, l: "Min" },
    { n: secs % 60, l: "Sec" },
  ].filter((c, i) => i > 0 || c.n > 0);
  const tiles = Math.min(drop.count, MAX_TILES);
  const extra = drop.count - tiles;
  const name = drop.name ?? "Next drop";

  return (
    <section className="relative px-4 py-24 md:px-6">
      <div className="mx-auto max-w-7xl">
        <SectionHeader
          eyebrow={live ? "Just dropped" : "Next drop"}
          title={live ? `${name} is live` : name}
          description={
            live
              ? "Unlocked. First come, first served."
              : `${drop.count} card${drop.count === 1 ? "" : "s"}, locked until the clock hits zero. No peeking.`
          }
        />

        {!live && (
          <div className="drop-clock" role="timer" aria-live="off" aria-label={`${name} countdown`}>
            {cells.map((c) => (
              <div key={c.l} className="cell">
                <div className="n font-mono">{pad(c.n)}</div>
                <div className="l display-font">{c.l}</div>
              </div>
            ))}
          </div>
        )}

        <div className={`drop-tiles${live ? " live" : ""}`}>
          {Array.from({ length: tiles }, (_, i) => {
            const card = live ? released[i] : undefined;
            const inner = (
              <>
                <span className="lock">
                  <img src="/brand/scammy-mark-outline.png" alt="" loading="lazy" />
                </span>
                {card && <ThumbImg className="real" src={card.image_url} alt={card.title} />}
                <span className="beam" />
              </>
            );
            const style = { "--i": i } as CSSProperties;
            return card ? (
              <Link
                key={i}
                to="/card/$slug"
                params={{ slug: card.slug }}
                className="drop-slot open"
                style={style}
              >
                {inner}
              </Link>
            ) : (
              <div key={i} className="drop-slot" style={style} aria-hidden>
                {inner}
              </div>
            );
          })}
          {extra > 0 && <div className="drop-more font-mono">+{extra}</div>}
        </div>
        {!live && (
          <p className="sr-only">
            {drop.count} locked card{drop.count === 1 ? "" : "s"}
          </p>
        )}
      </div>
    </section>
  );
}
