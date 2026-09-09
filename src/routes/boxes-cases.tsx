import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { zodValidator, fallback } from "@tanstack/zod-adapter";
import { z } from "zod";
import { PageShell } from "@/components/PageShell";
import { CardItem } from "@/components/CardItem";
import { SectionHeader } from "@/components/SectionHeader";
import { Particles } from "@/components/Particles";
import { availableCards, cardsQueryOptions, sortCards } from "@/lib/cards";

const subcategories = ["All", "Boxes", "Cases"] as const;
type Sub = (typeof subcategories)[number];
const sorts = ["recommended", "price-asc", "price-desc", "alpha"] as const;

const searchSchema = z.object({
  filter: fallback(z.enum(subcategories), "All").default("All"),
  sort: fallback(z.enum(sorts), "recommended").default("recommended"),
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
  const navigate = useNavigate({ from: "/boxes-cases" });
  const { data: allCards } = useSuspenseQuery(cardsQueryOptions());
  const cards = availableCards(allCards);
  const { filter, sort } = Route.useSearch();
  const items = cards.filter((c) => c.category === "boxes-cases");
  const visible = sortCards(
    filter === "All" ? items : items.filter((c) => c.subcategory === filter),
    sort,
  );

  return (
    <PageShell>
      <section className="relative py-20 px-4 md:px-6 overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-[oklch(0.2_0.18_25/0.3)] via-transparent to-transparent" />
        <Particles count={15} />
        <div className="relative mx-auto max-w-7xl">
          <p className="display-font text-xs uppercase tracking-[0.4em] text-neon mb-4">
            Sealed Product
          </p>
          <h1 className="display-font text-5xl md:text-7xl font-black text-foreground leading-tight">
            Boxes <span className="text-neon">& Cases</span>
          </h1>
          <p className="mt-6 text-lg text-muted-foreground max-w-2xl">
            The products that make us dream of pulling the Holy Grail.
          </p>

          <div className="mt-10 flex flex-wrap gap-2">
            {subcategories.map((cat) => (
              <Link
                key={cat}
                to="/boxes-cases"
                search={(prev) => ({ ...prev, filter: cat as Sub })}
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
            title="The Collection"
            eyebrow={
              filter === "All"
                ? `${items.length} in stock`
                : `${visible.length} of ${items.length} — ${filter}`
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
        </div>
      </section>
    </PageShell>
  );
}
