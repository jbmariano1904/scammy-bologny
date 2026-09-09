import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { zodValidator, fallback } from "@tanstack/zod-adapter";
import { z } from "zod";
import { PageShell } from "@/components/PageShell";
import { CardItem } from "@/components/CardItem";
import { SectionHeader } from "@/components/SectionHeader";
import { availableCards, cardsQueryOptions, sortCards } from "@/lib/cards";

const filters = ["All", "Pokémon", "Lorcana", "Sealed"] as const;
type Filter = (typeof filters)[number];
const sorts = ["recommended", "price-asc", "price-desc", "alpha"] as const;

const searchSchema = z.object({
  filter: fallback(z.enum(filters), "All").default("All"),
  sort: fallback(z.enum(sorts), "recommended").default("recommended"),
});

export const Route = createFileRoute("/tcg")({
  validateSearch: zodValidator(searchSchema),
  loader: ({ context: { queryClient } }) => queryClient.ensureQueryData(cardsQueryOptions()),
  head: () => ({
    meta: [
      { title: "TCG — Pokémon & Lorcana — Scammy Collectors" },
      {
        name: "description",
        content:
          "Premium TCG: Pokémon and Disney Lorcana. Holos, enchanted rares and sealed product.",
      },
      { property: "og:title", content: "TCG — Scammy Collectors" },
      { property: "og:description", content: "Pokémon and Lorcana cards, curated for collectors." },
    ],
  }),
  component: TcgPage,
});

function TcgPage() {
  const navigate = useNavigate({ from: "/tcg" });
  const { data: allCards } = useSuspenseQuery(cardsQueryOptions());
  const cards = availableCards(allCards);
  const { filter, sort } = Route.useSearch();
  const tcg = cards.filter((c) => c.category === "tcg");
  const visible = sortCards(
    filter === "All" ? tcg : tcg.filter((c) => c.subcategory === filter),
    sort,
  );

  return (
    <PageShell>
      <section className="relative py-20 px-4 md:px-6">
        <div className="mx-auto max-w-7xl">
          <p className="display-font text-xs uppercase tracking-[0.4em] text-neon mb-4">
            Trading Card Games
          </p>
          <h1 className="display-font text-5xl md:text-7xl font-black text-foreground">
            <span className="text-neon">TCG</span> Universe
          </h1>
          <p className="mt-6 text-lg text-muted-foreground max-w-2xl">
            Pokémon and Disney Lorcana — holos, enchanted rares, secret rares and sealed product.
            Authentic and chase-worthy.
          </p>
          <div className="mt-10 flex flex-wrap gap-2">
            {filters.map((cat) => (
              <Link
                key={cat}
                to="/tcg"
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
            title="TCG Inventory"
            eyebrow={
              filter === "All"
                ? `${tcg.length} cards available`
                : `${visible.length} of ${tcg.length} — ${filter}`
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
                to="/tcg"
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
