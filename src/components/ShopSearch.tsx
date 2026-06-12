import { useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import { CardItem } from "@/components/CardItem";
import { SectionHeader } from "@/components/SectionHeader";
import { CARD_TAGS, CARD_TYPES, MANUAL_CONDITIONS } from "@/lib/card-options";
import {
  cardParallel,
  cardPlayers,
  cardTeams,
  hasCardTag,
  sortCards,
  type Card,
  type CardSort,
} from "@/lib/cards";

export function ShopSearch({ cards }: { cards: Card[] }) {
  const [query, setQuery] = useState("");
  const [tag, setTag] = useState("All");
  const [condition, setCondition] = useState("All");
  const [parallel, setParallel] = useState("All");
  const [sort, setSort] = useState<CardSort>("recommended");

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = cards.filter((c) => {
      const matchesQuery =
        !q ||
        c.title.toLowerCase().includes(q) ||
        c.player.toLowerCase().includes(q) ||
        c.team.toLowerCase().includes(q) ||
        c.subcategory.toLowerCase().includes(q) ||
        cardPlayers(c).some((p) => p.toLowerCase().includes(q)) ||
        cardTeams(c).some((t) => t.toLowerCase().includes(q)) ||
        (c.competitions ?? []).some((comp) => comp.toLowerCase().includes(q));
      const matchesTag = tag === "All" || hasCardTag(c, tag);
      const matchesCondition = condition === "All" || c.condition === condition;
      const matchesParallel = parallel === "All" || cardParallel(c) === parallel;
      return matchesQuery && matchesTag && matchesCondition && matchesParallel;
    });
    return sortCards(filtered, sort);
  }, [cards, query, tag, condition, parallel, sort]);

  const isDefaultView =
    !query.trim() && tag === "All" && condition === "All" && parallel === "All";
  const displayed = isDefaultView ? results.slice(0, 4) : results;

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
                {" "}
                for <span className="text-neon">"{query}"</span>
              </>
            )}
          </p>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <FilterSelect label="Tag" value={tag} onChange={setTag} options={["All", ...CARD_TAGS]} />
          <FilterSelect
            label="Condition"
            value={condition}
            onChange={setCondition}
            options={["All", ...MANUAL_CONDITIONS]}
          />
          <FilterSelect
            label="Parallel"
            value={parallel}
            onChange={setParallel}
            options={["All", ...CARD_TYPES]}
          />
          <label className="block">
            <span className="block text-[10px] uppercase tracking-widest text-muted-foreground display-font mb-1.5">
              Sort
            </span>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as CardSort)}
              className="w-full h-11 rounded-md surface-glass border border-border px-3 text-sm focus:border-[var(--neon)] focus:outline-none"
            >
              <option value="recommended">Recommended</option>
              <option value="price-asc">Price: lowest to highest</option>
              <option value="price-desc">Price: highest to lowest</option>
              <option value="alpha">Alphabetical order (A–Z)</option>
            </select>
          </label>
        </div>

        <div className="mt-10">
          {displayed.length > 0 ? (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {displayed.map((c) => (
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

function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: readonly string[];
}) {
  return (
    <label className="block">
      <span className="block text-[10px] uppercase tracking-widest text-muted-foreground display-font mb-1.5">
        {label}
      </span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full h-11 rounded-md surface-glass border border-border px-3 text-sm focus:border-[var(--neon)] focus:outline-none"
      >
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </label>
  );
}
