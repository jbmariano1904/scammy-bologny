import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { zodValidator, fallback } from "@tanstack/zod-adapter";
import { z } from "zod";
import { PageShell } from "@/components/PageShell";
import { ProtoWrap, CategoryHead } from "@/components/CategoryHeader";
import { FilterChip } from "@/components/FilterChip";
import { BoxRow } from "@/components/boxes/BoxRow";
import { availableCards, cardsQueryOptions, sortCards } from "@/lib/cards";

const subcategories = ["All", "Boxes", "Cases"] as const;
type Sub = (typeof subcategories)[number];

const searchSchema = z.object({
  filter: fallback(z.enum(subcategories), "All").default("All"),
});

export const Route = createFileRoute("/boxes-cases")({
  validateSearch: zodValidator(searchSchema),
  loader: ({ context: { queryClient } }) => queryClient.ensureQueryData(cardsQueryOptions()),
  head: () => ({
    meta: [
      { title: "Boxes & Cases — Scammy Collectors" },
      {
        name: "description",
        content:
          "Sealed boxes and cases — the products that make us dream of pulling the Holy Grail.",
      },
      { property: "og:title", content: "Boxes & Cases — Scammy Collectors" },
      {
        property: "og:description",
        content: "The products that make us dream of pulling the Holy Grail.",
      },
    ],
  }),
  component: BoxesCasesPage,
});

function BoxesCasesPage() {
  const { data: allCards } = useSuspenseQuery(cardsQueryOptions());
  const cards = availableCards(allCards);
  const { filter } = Route.useSearch();
  const items = cards.filter((c) => c.category === "boxes-cases");
  const visible = sortCards(
    filter === "All" ? items : items.filter((c) => c.subcategory === filter),
    "recommended",
  );

  return (
    <PageShell>
      <section className="relative">
        <ProtoWrap>
          <CategoryHead
            eyebrow="Sealed Product"
            title="Boxes & Cases"
            description="Boxes aren't cards: the format is different, and what matters is what's inside."
          />
          <div className="flex flex-wrap gap-2 pb-[26px]">
            {subcategories.map((cat) => (
              <FilterChip
                key={cat}
                to="/boxes-cases"
                search={(prev) => ({ ...prev, filter: cat as Sub })}
                replace
                active={filter === cat}
                count={
                  cat === "All" ? items.length : items.filter((c) => c.subcategory === cat).length
                }
              >
                {cat}
              </FilterChip>
            ))}
          </div>
        </ProtoWrap>
      </section>

      <section className="pb-[60px]">
        <ProtoWrap>
          {visible.length > 0 ? (
            <div className="boxes-list">
              {visible.map((c) => (
                <BoxRow key={c.id} card={c} />
              ))}
            </div>
          ) : (
            <div className="surface-glass rounded-xl p-12 text-center border-dashed">
              <p className="display-font text-xl text-chrome-bright">
                Nothing in <span className="text-neon">{filter}</span> right now.
              </p>
              <Link
                to="/boxes-cases"
                search={{ filter: "All" }}
                replace
                className="mt-5 inline-flex btn-outline-neon px-5 py-2.5 rounded-md font-semibold text-sm"
              >
                Show all
              </Link>
            </div>
          )}
        </ProtoWrap>
      </section>
    </PageShell>
  );
}
