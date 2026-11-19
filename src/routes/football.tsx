import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { zodValidator, fallback } from "@tanstack/zod-adapter";
import { z } from "zod";
import { PageShell } from "@/components/PageShell";
import { EmptyState, emptyStateLinkClass } from "@/components/EmptyState";
import { ProtoWrap, CategoryHead } from "@/components/CategoryHeader";
import { FilterChip } from "@/components/FilterChip";
import { ClubSection } from "@/components/football/ClubSection";
import { isClubCard, mineFirst, useMyClub } from "@/lib/myClub";
import { useAccount } from "@/lib/account";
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
      { title: "World Football Cards | Scammy Collectors" },
      {
        name: "description",
        content: "Premium football trading cards from leagues and clubs around the world.",
      },
      { property: "og:title", content: "World Football Cards | Scammy Collectors" },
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
  // "Your club" (from the profile, signed in only): after the filters, the groups holding it
  // come first; the rest keep their order.
  const myClub = useMyClub();
  const clubs = mineFirst(groupByClub(filtered), (g) => g.cards.some((c) => isClubCard(c, myClub)));

  return (
    <PageShell>
      <section className="relative">
        <ProtoWrap>
          <CategoryHead
            eyebrow="Worldwide"
            title="Rest of Football"
            description="Every league. Every legend. From Old Trafford to the Bernabéu — the world's best football cards, grouped by club."
          />
          <ClubNote />
          <div className="flex flex-wrap gap-2 pb-[26px]">
            {filters.map((cat) => (
              <FilterChip
                key={cat}
                to="/football"
                search={{ filter: cat as Filter }}
                replace
                active={filter === cat}
              >
                {cat}
              </FilterChip>
            ))}
          </div>
        </ProtoWrap>
      </section>

      <section className="pb-24">
        <ProtoWrap>
          {clubs.length > 0 ? (
            <div>
              {clubs.map((group) => (
                <ClubSection key={group.club} club={group.club} cards={group.cards} />
              ))}
            </div>
          ) : (
            <EmptyState
              action={
                filter === "All" ? undefined : (
                  <Link
                    to="/football"
                    search={{ filter: "All" }}
                    replace
                    className={emptyStateLinkClass}
                  >
                    Show everything
                  </Link>
                )
              }
            >
              {filter === "All" ? "No cards here right now." : `No cards in ${filter} right now.`}
            </EmptyState>
          )}
        </ProtoWrap>
      </section>
    </PageShell>
  );
}

/** Where the club comes from: the profile. Signed out, nothing. */
function ClubNote() {
  const { user, profile } = useAccount();
  if (!user) return null;
  return (
    <p className="club-note font-mono pb-[18px]">
      {profile?.club ? (
        <>
          Your club: <span className="text-foreground">{profile.club}</span> ·{" "}
          <Link to="/account">Change</Link>
        </>
      ) : (
        <Link to="/account">Pick your club in your profile →</Link>
      )}
    </p>
  );
}
