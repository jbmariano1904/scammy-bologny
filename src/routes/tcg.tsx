import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { zodValidator, fallback } from "@tanstack/zod-adapter";
import { z } from "zod";
import { PageShell } from "@/components/PageShell";
import { EmptyState, emptyStateLinkClass } from "@/components/EmptyState";
import { ProtoWrap, CategoryHead } from "@/components/CategoryHeader";
import { FilterChip } from "@/components/FilterChip";
import { TcgTile } from "@/components/tcg/TcgTile";
import { availableCards, cardsQueryOptions, sortCards } from "@/lib/cards";

const filters = ["All", "Pokémon", "Lorcana", "Sealed"] as const;
type Filter = (typeof filters)[number];

const searchSchema = z.object({
  filter: fallback(z.enum(filters), "All").default("All"),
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
  const { data: allCards } = useSuspenseQuery(cardsQueryOptions());
  const cards = availableCards(allCards);
  const { filter } = Route.useSearch();
  const tcg = cards.filter((c) => c.category === "tcg");
  const visible = sortCards(
    filter === "All" ? tcg : tcg.filter((c) => c.subcategory === filter),
    "recommended",
  );

  return (
    <PageShell>
      <section className="relative">
        <ProtoWrap>
          <CategoryHead
            eyebrow="Trading Card Games"
            title="TCG Universe"
            description="Pokémon and Disney Lorcana — holos, enchanted rares, secret rares and sealed product. Authentic and chase-worthy."
          />
          <div className="flex flex-wrap gap-2 pb-[26px]">
            {filters.map((cat) => (
              <FilterChip
                key={cat}
                to="/tcg"
                search={{ filter: cat as Filter }}
                replace
                active={filter === cat}
                count={cat === "All" ? tcg.length : tcg.filter((c) => c.subcategory === cat).length}
              >
                {cat}
              </FilterChip>
            ))}
          </div>
        </ProtoWrap>
      </section>

      <section className="pb-24">
        <ProtoWrap>
          {visible.length > 0 ? (
            <div className="tcg-art pb-[60px]">
              {visible.map((c) => (
                <TcgTile key={c.id} card={c} />
              ))}
            </div>
          ) : (
            <EmptyState
              action={
                filter === "All" ? undefined : (
                  <Link
                    to="/tcg"
                    search={{ filter: "All" }}
                    replace
                    className={emptyStateLinkClass}
                  >
                    Show everything
                  </Link>
                )
              }
            >
              {filter === "All" ? "No cards here right now." : `No cards in ${filter} right now.`}
            </EmptyState>
          )}
        </ProtoWrap>
      </section>
    </PageShell>
  );
}
