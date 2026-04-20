import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { PageShell } from "@/components/PageShell";
import { CardItem } from "@/components/CardItem";
import { SectionHeader } from "@/components/SectionHeader";
import { Particles } from "@/components/Particles";
import { cardsQueryOptions } from "@/lib/cards";

export const Route = createFileRoute("/benfica")({
  loader: ({ context: { queryClient } }) => queryClient.ensureQueryData(cardsQueryOptions()),
  head: () => ({
    meta: [
      { title: "Benfica Cards & Collectibles — Scammy Collectors" },
      {
        name: "description",
        content:
          "Premium Benfica trading cards: legends, current squad, rookies, rare autos and numbered.",
      },
      { property: "og:title", content: "Benfica Cards — Scammy Collectors" },
      { property: "og:description", content: "The deepest Benfica card vault in Portugal." },
    ],
  }),
  component: BenficaPage,
});

const subcategories = ["All", "Legends", "Current Squad", "Rookies", "Rare / Autos"] as const;

function BenficaPage() {
  const { data: cards } = useSuspenseQuery(cardsQueryOptions());
  const benfica = cards.filter((c) => c.category === "benfica");

  return (
    <PageShell>
      <section className="relative py-20 px-4 md:px-6 overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-[oklch(0.2_0.18_25/0.3)] via-transparent to-transparent" />
        <Particles count={15} />
        <div className="relative mx-auto max-w-7xl">
          <p className="display-font text-xs uppercase tracking-[0.3em] text-neon mb-4">
            Glória Eterna
          </p>
          <h1 className="display-font text-5xl md:text-7xl font-black text-chrome leading-tight">
            <span className="text-neon">Benfica</span> Vault
          </h1>
          <p className="mt-6 text-lg text-muted-foreground max-w-2xl">
            From Eusébio to the Seixal academy of today. Legends, current squad, rookies and rare
            numbered autos — all authentic, all curated.
          </p>

          <div className="mt-10 flex flex-wrap gap-2">
            {subcategories.map((cat) => (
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
          <SectionHeader title="The Collection" eyebrow={`${benfica.length} cards in stock`} />
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {benfica.map((c) => (
              <CardItem key={c.id} card={c} />
            ))}
          </div>
        </div>
      </section>
    </PageShell>
  );
}
