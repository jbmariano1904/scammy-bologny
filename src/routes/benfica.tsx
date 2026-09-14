import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { zodValidator, fallback } from "@tanstack/zod-adapter";
import { z } from "zod";
import { PageShell } from "@/components/PageShell";
import { ProtoWrap, CategoryHead } from "@/components/CategoryHeader";
import { PlayerRow, type PlayerGroup } from "@/components/benfica/PlayerRow";
import { PlayerPanel } from "@/components/benfica/PlayerPanel";
import {
  availableCards,
  cardPlayers,
  cardsQueryOptions,
  slugifyName,
  type Card,
} from "@/lib/cards";

const searchSchema = z.object({
  player: fallback(z.string(), "").default(""),
  edition: fallback(z.string(), "All").default("All"),
});

export const Route = createFileRoute("/benfica")({
  validateSearch: zodValidator(searchSchema),
  loader: ({ context: { queryClient } }) => queryClient.ensureQueryData(cardsQueryOptions()),
  head: () => ({
    meta: [
      { title: "Benfica Cards & Collectibles — Scammy Collectors" },
      {
        name: "description",
        content:
          "Premium Benfica trading cards: legends, current squad, rookies, rare autos and numbered.",
      },
      { property: "og:title", content: "E Pluribus Unum — Benfica Collection | Scammy Collectors" },
      {
        property: "og:description",
        content: "SL Benfica, glória eterna. Legends, current squad, rookies and rare patch autos.",
      },
    ],
  }),
  component: BenficaPage,
});

function groupByPlayer(cards: Card[]): PlayerGroup[] {
  const map = new Map<string, Card[]>();
  for (const card of cards) {
    for (const player of cardPlayers(card)) {
      const name = player.trim();
      if (!name) continue;
      if (!map.has(name)) map.set(name, []);
      map.get(name)!.push(card);
    }
  }
  return Array.from(map.entries())
    .map(([name, playerCards]) => ({ name, slug: slugifyName(name), cards: playerCards }))
    .sort((a, b) => b.cards.length - a.cards.length || a.name.localeCompare(b.name));
}

function BenficaPage() {
  const { data: allCards } = useSuspenseQuery(cardsQueryOptions());
  const { player, edition } = Route.useSearch();
  const benfica = availableCards(allCards).filter((c) => c.category === "benfica");
  const groups = groupByPlayer(benfica);

  return (
    <PageShell>
      <section className="relative">
        <ProtoWrap>
          <CategoryHead
            eyebrow="SL Benfica · Glória Eterna"
            title="E Pluribus Unum"
            description="Pick a player to see their whole collection. Then narrow it down by edition."
          />
        </ProtoWrap>
      </section>

      <section className="pb-24">
        <ProtoWrap>
          {groups.length > 0 ? (
            <div className="benfica-roster">
              {groups.map((group, i) => {
                const isOpen = player === group.slug;
                return (
                  <div key={group.slug}>
                    <PlayerRow index={i + 1} group={group} open={isOpen} />
                    {isOpen && <PlayerPanel group={group} edition={edition} />}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="surface-glass rounded-xl p-12 text-center border-dashed mt-8">
              <p className="display-font text-xl text-chrome-bright">
                No cards in stock right now.
              </p>
              <p className="mt-2 text-sm text-muted-foreground">Check back soon.</p>
            </div>
          )}
        </ProtoWrap>
      </section>
    </PageShell>
  );
}
