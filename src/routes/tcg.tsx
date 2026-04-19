import { createFileRoute } from "@tanstack/react-router";
import { PageShell } from "@/components/PageShell";
import { CardItem } from "@/components/CardItem";
import { SectionHeader } from "@/components/SectionHeader";
import { getCardsByCategory } from "@/lib/data";

export const Route = createFileRoute("/tcg")({
  head: () => ({
    meta: [
      { title: "TCG — Pokémon, Dragon Ball, Yu-Gi-Oh — Scammy Collectors" },
      {
        name: "description",
        content: "Premium TCG: Pokémon, Dragon Ball, Yu-Gi-Oh and more. Holos, secret rares and sealed product.",
      },
      { property: "og:title", content: "TCG — Scammy Collectors" },
      { property: "og:description", content: "Pokémon, Dragon Ball, Yu-Gi-Oh and more." },
    ],
  }),
  component: TcgPage,
});

const filters = ["All", "Pokémon", "Dragon Ball", "Yu-Gi-Oh", "One Piece", "Sealed"];

function TcgPage() {
  const tcg = getCardsByCategory("tcg");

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
            Pokémon, Dragon Ball, Yu-Gi-Oh, One Piece — holos, secret rares, sealed product.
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
