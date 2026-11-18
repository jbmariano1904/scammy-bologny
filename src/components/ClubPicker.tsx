import { useId, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { cardsQueryOptions } from "@/lib/cards";
import { clubOptions, setMyClub, useMyClub } from "@/lib/myClub";

/**
 * The discreet "Your club" selector. `lazy` is for places where the cards may not be loaded
 * (the footer, on pages like /about): the club list is only fetched once the visitor reaches
 * for the selector, so those pages don't download the catalogue for nothing.
 */
export function ClubPicker({
  lazy = false,
  className = "",
}: {
  lazy?: boolean;
  className?: string;
}) {
  const id = useId();
  const club = useMyClub();
  const [wanted, setWanted] = useState(!lazy);
  const { data: cards } = useQuery({ ...cardsQueryOptions(), enabled: wanted });
  // Until the visitor reaches for it, the footer's list stays empty on the server and in the
  // browser alike: the cards may be in the server's cache but not in the page's, and two
  // different lists break hydration.
  const clubs = wanted ? clubOptions(cards ?? []) : [];
  // A club picked earlier that has no cards right now stays listed, so it can still be removed.
  const options = club && !clubs.includes(club) ? [club, ...clubs] : clubs;

  return (
    <div
      className={`club-picker font-mono ${className}`}
      onPointerEnter={() => setWanted(true)}
      onFocus={() => setWanted(true)}
    >
      <label htmlFor={id}>Your club</label>
      <select id={id} value={club ?? ""} onChange={(e) => setMyClub(e.target.value || null)}>
        <option value="">None</option>
        {options.map((name) => (
          <option key={name} value={name}>
            {name}
          </option>
        ))}
      </select>
    </div>
  );
}
