import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { PageShell } from "@/components/PageShell";
import { CardItem } from "@/components/CardItem";
import { SectionHeader } from "@/components/SectionHeader";
import { cardsQueryOptions } from "@/lib/cards";

export const Route = createFileRoute("/tcg")({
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

const filters = ["All", "Pokémon", "Lorcana", "Sealed"];

function TcgPage() {
  const { data: cards } = useSuspenseQuery(cardsQueryOptions());
  const tcg = cards.filter((c) => c.category === "tcg");

  return (
    <PageShell>
      <section className="relative py-20 px-4 md:px-6">
        <div className="mx-auto max-w-7xl">
          <p className="display-font text-xs uppercase tracking-[0.3em] text-neon mb-4">
            Trading Card Games
          </p>
          <h1 className="display-font text-5xl md:text-7xl font-black text-chrome">
            <span className="text-neon">TCG</span> Universe
          </h1>
          <p className="mt-6 text-lg text-muted-foreground max-w-2xl">
            Pokémon and Disney Lorcana — holos, enchanted rares, secret rares and sealed product.
            Authentic and chase-worthy.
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
          <SectionHeader title="TCG Inventory" eyebrow={`${tcg.length} cards available`} />
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {tcg.map((c) => (
              <CardItem key={c.id} card={c} />
            ))}
          </div>
        </div>
      </section>
    </PageShell>
  );
}
