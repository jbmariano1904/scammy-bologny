import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { PageShell } from "@/components/PageShell";
import { SectionHeader } from "@/components/SectionHeader";
import { Particles } from "@/components/Particles";
import { TierCard } from "@/components/mystery/TierCard";
import { availableCards, cardsQueryOptions, sortCards, type Card } from "@/lib/cards";
import { SUBCATEGORIES } from "@/lib/card-options";

export const Route = createFileRoute("/mystery-packs")({
  loader: ({ context: { queryClient } }) => queryClient.ensureQueryData(cardsQueryOptions()),
  head: () => ({
    meta: [
      { title: "Mystery Packs — Scammy Collectors" },
      {
        name: "description",
        content:
          "Every pack contains a guaranteed hit. The only question is which one you'll find.",
      },
      { property: "og:title", content: "Mystery Packs — Scammy Collectors" },
      {
        property: "og:description",
        content:
          "Every pack contains a guaranteed hit. The only question is which one you'll find.",
      },
    ],
  }),
  component: MysteryPacksPage,
});

type Tier = { name: string; cards: Card[] };

function groupByTier(cards: Card[]): Tier[] {
  const knownOrder = SUBCATEGORIES["mystery-packs"] ?? [];
  const byName = new Map<string, Card[]>();
  for (const card of cards) {
    const key = card.subcategory || "Mystery Pack";
    if (!byName.has(key)) byName.set(key, []);
    byName.get(key)!.push(card);
  }
  const ordered = [...byName.keys()].sort((a, b) => {
    const ia = knownOrder.indexOf(a);
    const ib = knownOrder.indexOf(b);
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    const avg = (list: Card[]) => list.reduce((s, c) => s + c.price, 0) / list.length;
    return avg(byName.get(a)!) - avg(byName.get(b)!);
  });
  return ordered.map((name) => ({ name, cards: sortCards(byName.get(name)!, "price-asc") }));
}

function MysteryPacksPage() {
  const { data: allCards } = useSuspenseQuery(cardsQueryOptions());
  const items = availableCards(allCards).filter((c) => c.category === "mystery-packs");
  const tiers = groupByTier(items);

  return (
    <PageShell>
      <section className="relative py-20 px-4 md:px-6 overflow-hidden">
        <Particles count={15} />
        <div className="relative mx-auto max-w-7xl">
          <p className="display-font text-xs uppercase tracking-[0.4em] text-neon mb-4">
            Guaranteed Hits
          </p>
          <h1 className="display-font text-5xl md:text-7xl font-black text-foreground leading-tight">
            Mystery <span className="text-neon">Packs</span>
          </h1>
          <p className="mt-6 text-lg text-muted-foreground max-w-2xl">
            It's not a catalogue, it's a bet. Three tiers, and what's in each one.
          </p>
        </div>
      </section>

      <section className="px-4 md:px-6 pb-24">
        <div className="mx-auto max-w-7xl">
          <SectionHeader
            title="Pick Your Tier"
            eyebrow={`${tiers.length} tiers · ${items.length} packs available`}
          />
          {tiers.length > 0 ? (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 items-start pt-4">
              {tiers.map((tier, i) => (
                <TierCard
                  key={tier.name}
                  tier={tier.name}
                  cards={tier.cards}
                  highlighted={i === tiers.length - 1 && tiers.length > 1}
                />
              ))}
            </div>
          ) : (
            <div className="surface-glass rounded-xl p-12 text-center border-dashed">
              <p className="display-font text-xl text-chrome-bright">
                No packs in stock right now.
              </p>
              <p className="mt-2 text-sm text-muted-foreground">Check back soon.</p>
            </div>
          )}
        </div>
      </section>
    </PageShell>
  );
}
