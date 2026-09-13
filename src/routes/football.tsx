import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { zodValidator, fallback } from "@tanstack/zod-adapter";
import { z } from "zod";
import { PageShell } from "@/components/PageShell";
import { SectionHeader } from "@/components/SectionHeader";
import { ClubSection } from "@/components/football/ClubSection";
import {
  availableCards,
  cardTeams,
  cardsQueryOptions,
  isPatchAutoCard,
  type Card,
} from "@/lib/cards";

const filters = [
  "All",
  "Premier League",
  "La Liga",
  "Serie A",
  "Bundesliga",
  "Ligue 1",
  "International",
  "Patch / Auto",
  "Other Leagues",
] as const;
type Filter = (typeof filters)[number];

const searchSchema = z.object({
  filter: fallback(z.enum(filters), "All").default("All"),
});

export const Route = createFileRoute("/football")({
  validateSearch: zodValidator(searchSchema),
  loader: ({ context: { queryClient } }) => queryClient.ensureQueryData(cardsQueryOptions()),
  head: () => ({
    meta: [
      { title: "World Football Cards — Scammy Collectors" },
      {
        name: "description",
        content: "Premium football trading cards from leagues and clubs around the world.",
      },
      { property: "og:title", content: "World Football Cards — Scammy Collectors" },
      { property: "og:description", content: "Football cards from around the world." },
    ],
  }),
  component: FootballPage,
});

type ClubGroup = { club: string; cards: Card[] };

function groupByClub(cards: Card[]): ClubGroup[] {
  const map = new Map<string, Card[]>();
  for (const card of cards) {
    const club = (cardTeams(card)[0] || card.team || "Other").trim();
    if (!map.has(club)) map.set(club, []);
    map.get(club)!.push(card);
  }
  return Array.from(map.entries())
    .map(([club, clubCards]) => ({ club, cards: clubCards }))
    .sort((a, b) => b.cards.length - a.cards.length || a.club.localeCompare(b.club));
}

function FootballPage() {
  const { data: allCards } = useSuspenseQuery(cardsQueryOptions());
  const { filter } = Route.useSearch();
  const football = availableCards(allCards).filter((c) => c.category === "football");
  const filtered = football.filter(
    (c) =>
      filter === "All" ||
      c.subcategory === filter ||
      c.team === filter ||
      cardTeams(c).includes(filter) ||
      (filter === "Patch / Auto" && isPatchAutoCard(c)),
  );
  const clubs = groupByClub(filtered);

  return (
    <PageShell>
      <section className="relative py-20 px-4 md:px-6">
        <div className="mx-auto max-w-7xl">
          <p className="display-font text-xs uppercase tracking-[0.4em] text-neon mb-4">
            Worldwide
          </p>
          <h1 className="display-font text-5xl md:text-7xl font-black text-foreground">
            Rest of <span className="text-neon">Football</span>
          </h1>
          <p className="mt-6 text-lg text-muted-foreground max-w-2xl">
            Every league. Every legend. From Old Trafford to the Bernabéu — the world's best
            football cards, grouped by club.
          </p>
          <div className="mt-10 flex flex-wrap gap-2">
            {filters.map((cat) => (
              <Link
                key={cat}
                to="/football"
                search={{ filter: cat as Filter }}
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
        </div>
      </section>

      <section className="pb-24 px-4 md:px-6">
        <div className="mx-auto max-w-7xl">
          <SectionHeader
            title="Football Inventory"
            eyebrow={
              filter === "All"
                ? `${clubs.length} clubs · ${football.length} cards available`
                : `${filtered.length} of ${football.length} — ${filter}`
            }
          />
          {clubs.length > 0 ? (
            <div>
              {clubs.map((group) => (
                <ClubSection key={group.club} club={group.club} cards={group.cards} />
              ))}
            </div>
          ) : (
            <div className="surface-glass rounded-xl p-12 text-center border-dashed">
              <p className="display-font text-xl text-chrome-bright">
                No cards in <span className="text-neon">{filter}</span> right now.
              </p>
              <Link
                to="/football"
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
