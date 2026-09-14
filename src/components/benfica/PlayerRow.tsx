import { Link } from "@tanstack/react-router";
import { editionCounts, type Card } from "@/lib/cards";

export type PlayerGroup = { name: string; slug: string; cards: Card[] };

/** Literal port of `.pl` from entrega/prototipos/02-benfica-jogadores.html, level 1 (roster). */
export function PlayerRow({
  index,
  group,
  open,
}: {
  index: number;
  group: PlayerGroup;
  open: boolean;
}) {
  const editions = editionCounts(group.cards);

  return (
    <Link
      to="/benfica"
      search={{ player: open ? "" : group.slug, edition: "All" }}
      replace
      className={`benfica-pl ${open ? "on" : ""}`}
    >
      <span className="n font-mono">{String(index).padStart(2, "0")}</span>
      <span className="nm display-font">{group.name}</span>
      <span className="sets font-mono">{editions.map((e) => e.name).join(" · ")}</span>
      <span className="ct font-mono">
        {group.cards.length} card{group.cards.length === 1 ? "" : "s"}
      </span>
    </Link>
  );
}
