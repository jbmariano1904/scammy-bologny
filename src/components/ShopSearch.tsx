import { useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import { CardItem } from "@/components/CardItem";
import { SectionHeader } from "@/components/SectionHeader";
import type { Card } from "@/lib/cards";

export function ShopSearch({ cards }: { cards: Card[] }) {
  const [query, setQuery] = useState("");

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return cards;
    return cards.filter((c) => {
      return (
        c.title.toLowerCase().includes(q) ||
        c.player.toLowerCase().includes(q) ||
        c.team.toLowerCase().includes(q) ||
        c.subcategory.toLowerCase().includes(q)
      );
    });
  }, [cards, query]);

  return (
    <section id="shop" className="relative py-24 px-4 md:px-6">
      <div className="mx-auto max-w-7xl">
        <SectionHeader
          eyebrow="The full vault"
          title="Shop the Collection"
          description="Search instantly by player, team, or card name."
        />

        <div className="mt-8 max-w-2xl">
          <div className="relative group">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground group-focus-within:text-neon transition-colors" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by player, team or card name…"
              className="w-full h-14 rounded-md surface-glass border border-border focus:border-[var(--neon)] focus:outline-none focus:ring-1 focus:ring-[var(--neon)] pl-11 pr-11 text-base text-chrome-bright placeholder:text-muted-foreground transition-colors"
              aria-label="Search cards"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:text-neon hover:bg-card transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <p className="mt-3 text-xs uppercase tracking-widest text-muted-foreground display-font">
            {results.length} {results.length === 1 ? "result" : "results"}
            {query && (
              <>
                {" "}for <span className="text-neon">"{query}"</span>
              </>
            )}
          </p>
        </div>

        <div className="mt-10">
          {results.length > 0 ? (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {results.map((c) => (
                <CardItem key={c.id} card={c} />
              ))}
            </div>
          ) : (
            <div className="surface-glass rounded-xl p-12 text-center border-dashed">
              <p className="display-font text-xl text-chrome-bright">No cards match that search.</p>
              <p className="mt-2 text-sm text-muted-foreground">
                Try a player name, a team, or a card title.
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
