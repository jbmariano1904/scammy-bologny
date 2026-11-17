import { FootballTile } from "@/components/football/FootballTile";
import type { Card } from "@/lib/cards";
import { isClubCard, mineFirst, useMyClub } from "@/lib/myClub";

export function ClubSection({ club, cards }: { club: string; cards: Card[] }) {
  const myClub = useMyClub();
  return (
    <section className="relative">
      <div className="football-clubband">
        <h2 className="display-font">{club}</h2>
        <span className="ln" />
        <span className="c font-mono">
          {cards.length} piece{cards.length === 1 ? "" : "s"}
        </span>
      </div>
      <div className="football-mosaic py-[22px]">
        {mineFirst(cards, (c) => isClubCard(c, myClub)).map((c) => (
          <FootballTile key={c.id} card={c} yourClub={isClubCard(c, myClub)} />
        ))}
      </div>
    </section>
  );
}
