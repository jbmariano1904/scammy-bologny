import { Link } from "@tanstack/react-router";
import { editionCounts, type Card } from "@/lib/cards";

export type PlayerGroup = { name: string; slug: string; cards: Card[] };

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
      className={`group flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1 sm:gap-4 py-5 pl-4 -ml-4 border-l-2 transition-colors duration-300 ease-in-out ${
        open
          ? "border-[var(--neon)] bg-[oklch(0.58_0.24_25/0.06)]"
          : "border-transparent hover:bg-[oklch(0.58_0.24_25/0.04)]"
      }`}
    >
      <div className="flex items-baseline gap-4 min-w-0">
        <span className="font-mono text-sm text-muted-foreground w-8 shrink-0">
          {String(index).padStart(2, "0")}
        </span>
        <h3
          className={`display-font text-2xl md:text-3xl font-extrabold tracking-[-0.02em] truncate transition-colors duration-300 ease-in-out ${
            open ? "text-neon" : "text-foreground group-hover:text-neon-bright"
          }`}
        >
          {group.name}
        </h3>
      </div>
      <div className="flex items-center gap-4 pl-12 sm:pl-0 text-xs text-muted-foreground shrink-0">
        <span className="hidden md:inline uppercase tracking-[0.2em] display-font truncate max-w-xs">
          {editions.map((e) => e.name).join(" · ")}
        </span>
        <span className="font-mono text-foreground whitespace-nowrap">
          {group.cards.length} card{group.cards.length === 1 ? "" : "s"}
        </span>
      </div>
    </Link>
  );
}
