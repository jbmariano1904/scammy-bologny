import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { PageShell } from "@/components/PageShell";
import { CardItem } from "@/components/CardItem";
import { SectionHeader } from "@/components/SectionHeader";
import { cardsQueryOptions } from "@/lib/cards";

export const Route = createFileRoute("/football")({
  loader: ({ context: { queryClient } }) => queryClient.ensureQueryData(cardsQueryOptions()),
  head: () => ({
    meta: [
      { title: "World Football Cards — Scammy Collectors" },
      {
        name: "description",
        content:
          "Premium football trading cards from leagues around the world. Premier League, La Liga, Champions League and more.",
      },
      { property: "og:title", content: "World Football Cards — Scammy Collectors" },
      { property: "og:description", content: "Football cards from around the world." },
    ],
  }),
  component: FootballPage,
});

const filters = ["All", "Premier League", "La Liga", "Serie A", "Champions League", "International"];

function FootballPage() {
  const { data: cards } = useSuspenseQuery(cardsQueryOptions());
  const football = cards.filter((c) => c.category === "football");

  return (
    <PageShell>
      <section className="relative py-20 px-4 md:px-6">
        <div className="mx-auto max-w-7xl">
          <p className="display-font text-xs uppercase tracking-[0.3em] text-neon mb-4">
            Worldwide
          </p>
          <h1 className="display-font text-5xl md:text-7xl font-black text-chrome">
            Rest of <span className="text-neon">Football</span>
          </h1>
          <p className="mt-6 text-lg text-muted-foreground max-w-2xl">
            Every league. Every legend. From Old Trafford to the Bernabéu — the world's best
            football cards, curated for collectors.
          </p>
          <div className="mt-10 flex flex-wrap gap-2">
            {filters.map((cat) => (
              <button
                key={cat}
                className="px-4 py-2 rounded-full text-sm font-medium border border-border hover:border-[var(--neon)] hover:text-neon transition-colors first:badge-neon"
              >
                {cat}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="px-4 md:px-6 pb-24">
        <div className="mx-auto max-w-7xl">
          <SectionHeader title="Football Inventory" eyebrow={`${football.length} cards available`} />
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {football.map((c) => (
              <CardItem key={c.id} card={c} />
            ))}
          </div>
        </div>
      </section>
    </PageShell>
  );
}
