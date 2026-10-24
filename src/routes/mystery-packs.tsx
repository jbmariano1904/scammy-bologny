import { createFileRoute, redirect } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { PageShell } from "@/components/PageShell";
import { ProtoWrap, CategoryHead } from "@/components/CategoryHeader";
import { TierCard } from "@/components/mystery/TierCard";
import { availableCards, cardsQueryOptions, sortCards, type Card } from "@/lib/cards";
import { SUBCATEGORIES } from "@/lib/card-options";
import { SHOW_MYSTERY_PACKS } from "@/lib/site";

export const Route = createFileRoute("/mystery-packs")({
  beforeLoad: () => {
    if (!SHOW_MYSTERY_PACKS) throw redirect({ to: "/" });
  },
  loader: ({ context: { queryClient } }) => queryClient.ensureQueryData(cardsQueryOptions()),
  head: () => ({
    meta: [
      { title: "Mystery Packs | Scammy Collectors" },
      {
        name: "description",
        content:
          "Every pack contains a guaranteed hit. The only question is which one you'll find.",
      },
      { property: "og:title", content: "Mystery Packs | Scammy Collectors" },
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

/**
 * Always seeds the three canonical tiers (even empty) so the staircase layout renders with its
 * own branded empty state instead of collapsing away — the mystery-packs category has been
 * empty in this data set, and the page should still look intentional.
 */
function groupByTier(cards: Card[]): Tier[] {
  const knownOrder = SUBCATEGORIES["mystery-packs"] ?? [];
  const byName = new Map<string, Card[]>(knownOrder.map((name) => [name, []]));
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
    const avg = (list: Card[]) => list.reduce((s, c) => s + c.price, 0) / (list.length || 1);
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
      <section className="relative">
        <ProtoWrap>
          <CategoryHead
            eyebrow="Curated Luck"
            title="Mystery Packs"
            description="It's not a catalogue, it's an offer. Three tiers, and what's in each one."
          />
        </ProtoWrap>
      </section>

      <section className="pb-24">
        <ProtoWrap>
          <div className="mystery-tiers pt-[22px] pb-[80px]">
            {tiers.map((tier, i) => (
              <TierCard
                key={tier.name}
                tier={tier.name}
                cards={tier.cards}
                step={i === tiers.length - 1 && tiers.length > 1 ? "t3" : i === 0 ? "t1" : "t2"}
              />
            ))}
          </div>
        </ProtoWrap>
      </section>
    </PageShell>
  );
}
