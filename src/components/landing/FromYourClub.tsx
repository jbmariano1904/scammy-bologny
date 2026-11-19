import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { CardItem } from "@/components/CardItem";
import { SectionHeader } from "@/components/SectionHeader";
import type { Card } from "@/lib/cards";
import { isClubCard, useMyClub } from "@/lib/myClub";
import { isFootballCard } from "@/lib/playerStats";

/** Homepage row for signed-in people with a club on their profile. No club, or no cards: no row. */
export function FromYourClub({ cards }: { cards: Card[] }) {
  const club = useMyClub();
  const mine = cards.filter((c) => isFootballCard(c) && isClubCard(c, club));
  if (!club || mine.length === 0) return null;
  const allBenfica = mine.every((c) => c.category === "benfica");

  return (
    <section className="relative px-4 py-24 md:px-6">
      <div className="mx-auto max-w-7xl">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <SectionHeader
            eyebrow="From your club"
            title={club}
            description="You picked the badge. Here's what we have with it on."
          />
          <Link
            to={allBenfica ? "/benfica" : "/football"}
            className="group mb-10 inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors duration-300 ease-in-out hover:text-neon"
          >
            View all
            <ArrowRight className="h-4 w-4 transition-transform duration-300 ease-in-out group-hover:translate-x-1" />
          </Link>
        </div>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {mine.slice(0, 4).map((card) => (
            <CardItem key={card.id} card={card} yourClub />
          ))}
        </div>
      </div>
    </section>
  );
}
