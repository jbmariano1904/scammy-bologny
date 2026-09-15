import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { BenficaCard } from "@/components/benfica/BenficaCard";
import { FilterChip } from "@/components/FilterChip";
import { editionCounts, sortCards } from "@/lib/cards";
import type { PlayerGroup } from "./PlayerRow";

/**
 * Literal port of `.pbody`/`.pbar`/`.sets-row`/`.cards` from
 * entrega/prototipos/02-benfica-jogadores.html, level 2 (player panel).
 */
export function PlayerPanel({
  group,
  edition,
  open,
}: {
  group: PlayerGroup;
  edition: string;
  open: boolean;
}) {
  const editions = editionCounts(group.cards);
  const visible = sortCards(
    edition === "All"
      ? group.cards
      : group.cards.filter((c) => (c.collection ?? "").trim() === edition),
    "recommended",
  );

  return (
    // Every panel stays mounted so the open/close is a real max-height transition, the way the
    // prototype does it. The card images are lazy, so the closed ones cost nothing to fetch.
    <div className={`benfica-panelwrap ${open ? "open" : ""}`} aria-hidden={!open}>
      <div className="benfica-pbody">
        <div className="benfica-pbar">
          <div>
            <p className="big display-font">{group.name}</p>
            <p className="sub font-mono">
              {group.cards.length} piece{group.cards.length === 1 ? "" : "s"} · {editions.length}{" "}
              edition{editions.length === 1 ? "" : "s"}
            </p>
          </div>
          <Link
            to="/benfica"
            search={{ player: "", edition: "All" }}
            replace
            className="benfica-close font-mono"
          >
            Close ✕
          </Link>
        </div>

        <div className="flex flex-wrap gap-2 mb-[26px]">
          <FilterChipLocal
            slug={group.slug}
            edition="All"
            active={edition === "All"}
            count={group.cards.length}
          >
            All
          </FilterChipLocal>
          {editions.map((e) => (
            <FilterChipLocal
              key={e.name}
              slug={group.slug}
              edition={e.name}
              active={edition === e.name}
              count={e.count}
            >
              {e.name}
            </FilterChipLocal>
          ))}
        </div>

        <div className="benfica-cards">
          {visible.map((c) => (
            <BenficaCard key={c.id} card={c} />
          ))}
        </div>
      </div>
    </div>
  );
}

/** Thin wrapper around the shared FilterChip so callers don't repeat the /benfica search shape. */
function FilterChipLocal({
  slug,
  edition,
  active,
  count,
  children,
}: {
  slug: string;
  edition: string;
  active: boolean;
  count: number;
  children: ReactNode;
}) {
  return (
    <FilterChip
      to="/benfica"
      search={{ player: slug, edition }}
      replace
      active={active}
      count={count}
    >
      {children}
    </FilterChip>
  );
}
