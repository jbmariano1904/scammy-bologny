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
  // The prototype's mock never went past three editions, so the `auto` column was always narrow.
  // With real data (Di María has five, with the season prefix) the list eats the name column and
  // wraps the name onto two lines — so the row shows the first three and counts the rest.
  const setsLabel =
    editions
      .slice(0, 3)
      .map((e) => e.name)
      .join(" · ") + (editions.length > 3 ? ` · +${editions.length - 3}` : "");

  return (
    <Link
      to="/benfica"
      search={{ player: open ? "" : group.slug, edition: "All" }}
      replace
      className={`benfica-pl ${open ? "on" : ""}`}
    >
      <span className="n font-mono">{String(index).padStart(2, "0")}</span>
      <span className="nm display-font">{group.name}</span>
      <span className="sets font-mono">{setsLabel}</span>
      <span className="ct font-mono">
        {group.cards.length} card{group.cards.length === 1 ? "" : "s"}
      </span>
    </Link>
  );
}
