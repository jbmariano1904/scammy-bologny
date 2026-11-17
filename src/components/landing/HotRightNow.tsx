import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { SectionHeader } from "@/components/SectionHeader";
import { ThumbImg } from "@/components/ThumbImg";
import { displayTitle, type Card } from "@/lib/cards";
import { HOT_MIN_CARDS, hotCardsQueryOptions, hotList, type HotPeriod } from "@/lib/hotCards";

const PERIODS: { key: HotPeriod; label: string }[] = [
  { key: "today", label: "Today" },
  { key: "week", label: "This week" },
];
const SHOWN = 4;

/**
 * The most viewed cards, ranked, with the real view count and a bar relative to the first.
 * A period only counts with HOT_MIN_CARDS cards at 5 views or more; with neither period there,
 * the section doesn't render at all.
 */
export function HotRightNow({ cards }: { cards: Card[] }) {
  const today = hotList(useQuery(hotCardsQueryOptions("today")).data ?? [], cards);
  const week = hotList(useQuery(hotCardsQueryOptions("week")).data ?? [], cards);
  const lists = { today, week };
  const ready = PERIODS.filter((p) => lists[p.key].length >= HOT_MIN_CARDS);
  const [picked, setPicked] = useState<HotPeriod>("today");

  if (ready.length === 0) return null;
  const period = ready.some((p) => p.key === picked) ? picked : ready[0].key;
  const rows = lists[period].slice(0, SHOWN);
  const top = rows[0].views;

  return (
    <section className="relative px-4 py-24 md:px-6">
      <div className="mx-auto max-w-7xl">
        <SectionHeader
          eyebrow="What everyone's staring at"
          title="Hot right now"
          description="The most viewed cards on the site. Real counts, no hype."
        />

        {ready.length > 1 && (
          <div className="mb-6 flex gap-2" role="group" aria-label="Period">
            {PERIODS.map((p) => (
              <button
                key={p.key}
                type="button"
                aria-pressed={period === p.key}
                onClick={() => setPicked(p.key)}
                className={`rounded-full border px-4 py-1.5 text-xs transition-colors duration-300 ease-in-out ${
                  period === p.key
                    ? "badge-neon"
                    : "border-border text-muted-foreground hover:border-[var(--neon)] hover:text-neon"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        )}

        <ol className="hot-list">
          {rows.map(({ card, views }, i) => (
            <li key={card.id}>
              <Link to="/card/$slug" params={{ slug: card.slug }} className="hot-row">
                <span className="rank font-mono">{String(i + 1).padStart(2, "0")}</span>
                <ThumbImg src={card.image_url} alt="" loading="lazy" />
                <span className="main">
                  <span className="name">
                    <span className="t">{displayTitle(card.title)}</span>
                    <span className="n font-mono">
                      {views} view{views === 1 ? "" : "s"}
                    </span>
                  </span>
                  <span className="bar">
                    {/* Keyed by period so the bar grows again when the list changes. */}
                    <i key={period} style={{ width: `${(views / top) * 100}%` }} />
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
