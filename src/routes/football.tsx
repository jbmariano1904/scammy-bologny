import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { zodValidator, fallback } from "@tanstack/zod-adapter";
import { z } from "zod";
import { PageShell } from "@/components/PageShell";
import { CardItem } from "@/components/CardItem";
import { SectionHeader } from "@/components/SectionHeader";
import {
  availableCards,
  cardTeams,
  cardsQueryOptions,
  isPatchAutoCard,
  sortCards,
} from "@/lib/cards";

const filters = [
  "All",
  "Premier League",
  "La Liga",
  "Serie A",
  "Bundesliga",
  "Ligue 1",
  "International",
  "Patch / Auto",
  "Other Leagues",
] as const;
type Filter = (typeof filters)[number];
const sorts = ["recommended", "price-asc", "price-desc", "alpha"] as const;

const searchSchema = z.object({
  filter: fallback(z.enum(filters), "All").default("All"),
  sort: fallback(z.enum(sorts), "recommended").default("recommended"),
});

export const Route = createFileRoute("/football")({
  validateSearch: zodValidator(searchSchema),
  loader: ({ context: { queryClient } }) => queryClient.ensureQueryData(cardsQueryOptions()),
  head: () => ({
    meta: [
      { title: "World Football Cards — Scammy Collectors" },
      {
        name: "description",
        content: "Premium football trading cards from leagues and clubs around the world.",
      },
      { property: "og:title", content: "World Football Cards — Scammy Collectors" },
      { property: "og:description", content: "Football cards from around the world." },
    ],
  }),
  component: FootballPage,
});

function FootballPage() {
  const navigate = useNavigate({ from: "/football" });
  const { data: allCards } = useSuspenseQuery(cardsQueryOptions());
  const cards = availableCards(allCards);
  const { filter, sort } = Route.useSearch();
  const football = cards.filter((c) => c.category === "football");
  const visible = sortCards(
    filter === "All"
      ? football
      : football.filter(
          (c) =>
            c.subcategory === filter ||
            c.team === filter ||
            cardTeams(c).includes(filter) ||
            (filter === "Patch / Auto" && isPatchAutoCard(c)),
        ),
    sort,
  );

  return (
    <PageShell>
      <section className="relative py-20 px-4 md:px-6">
        <div className="mx-auto max-w-7xl">
          <p className="display-font text-xs uppercase tracking-[0.4em] text-neon mb-4">
            Worldwide
          </p>
          <h1 className="display-font text-5xl md:text-7xl font-black text-foreground">
            Rest of <span className="text-neon">Football</span>
          </h1>
          <p className="mt-6 text-lg text-muted-foreground max-w-2xl">
            Every league. Every legend. From Old Trafford to the Bernabéu — the world's best
            football cards, curated for collectors.
          </p>
          <div className="mt-10 flex flex-wrap gap-2">
            {filters.map((cat) => (
              <Link
                key={cat}
                to="/football"
                search={(prev) => ({ ...prev, filter: cat as Filter })}
                replace
                className={`px-4 py-2 rounded-full text-sm font-medium border transition-colors ${
                  filter === cat
                    ? "badge-neon border-transparent"
                    : "border-border hover:border-[var(--neon)] hover:text-neon"
                }`}
              >
                {cat}
              </Link>
            ))}
          </div>
          <div className="mt-5 max-w-xs">
            <select
              value={sort}
              onChange={(e) =>
                navigate({ search: (prev) => ({ ...prev, sort: e.target.value as typeof sort }) })
              }
              className="w-full h-11 rounded-md surface-glass border border-border px-3 text-sm focus:border-[var(--neon)] focus:outline-none"
            >
              <option value="recommended">Recommended</option>
              <option value="price-asc">Price: lowest to highest</option>
              <option value="price-desc">Price: highest to lowest</option>
              <option value="alpha">Alphabetical order (A–Z)</option>
            </select>
          </div>
        </div>
      </section>

      <section className="px-4 md:px-6 pb-24">
        <div className="mx-auto max-w-7xl">
          <SectionHeader
            title="Football Inventory"
            eyebrow={
              filter === "All"
                ? `${football.length} cards available`
                : `${visible.length} of ${football.length} — ${filter}`
            }
          />
          {visible.length > 0 ? (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {visible.map((c) => (
                <CardItem key={c.id} card={c} />
              ))}
            </div>
          ) : (
            <div className="surface-glass rounded-xl p-12 text-center border-dashed">
              <p className="display-font text-xl text-chrome-bright">
                No cards in <span className="text-neon">{filter}</span> right now.
              </p>
              <Link
                to="/football"
                search={{ filter: "All" }}
                replace
                className="mt-5 inline-flex btn-outline-neon px-5 py-2.5 rounded-md font-semibold text-sm"
              >
                Show all
              </Link>
            </div>
          )}
        </div>
      </section>
    </PageShell>
  );
}
