import { Link } from "@tanstack/react-router";
import { X } from "lucide-react";
import { CardItem } from "@/components/CardItem";
import { editionCounts, sortCards } from "@/lib/cards";
import type { PlayerGroup } from "./PlayerRow";

export function PlayerPanel({ group, edition }: { group: PlayerGroup; edition: string }) {
  const editions = editionCounts(group.cards);
  const visible = sortCards(
    edition === "All"
      ? group.cards
      : group.cards.filter((c) => (c.collection ?? "").trim() === edition),
    "recommended",
  );

  return (
    <div className="pb-10 pl-12 pr-1 animate-in fade-in slide-in-from-top-2 duration-500 ease-in-out">
      <div className="flex items-center justify-between mb-5 pt-1">
        <p className="text-sm text-muted-foreground">
          {group.cards.length} card{group.cards.length === 1 ? "" : "s"} · {editions.length} edition
          {editions.length === 1 ? "" : "s"}
        </p>
        <Link
          to="/benfica"
          search={{ player: "", edition: "All" }}
          replace
          className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.3em] text-muted-foreground hover:text-neon transition-colors"
        >
          Close <X className="h-3 w-3" />
        </Link>
      </div>

      <div className="flex flex-wrap gap-2 mb-6">
        <Link
          to="/benfica"
          search={{ player: group.slug, edition: "All" }}
          replace
          className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
            edition === "All"
              ? "badge-neon border-transparent"
              : "border-border hover:border-[var(--neon)] hover:text-neon"
          }`}
        >
          All ({group.cards.length})
        </Link>
        {editions.map((e) => (
          <Link
            key={e.name}
            to="/benfica"
            search={{ player: group.slug, edition: e.name }}
            replace
            className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
              edition === e.name
                ? "badge-neon border-transparent"
                : "border-border hover:border-[var(--neon)] hover:text-neon"
            }`}
          >
            {e.name} ({e.count})
          </Link>
        ))}
      </div>

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {visible.map((c) => (
          <CardItem key={c.id} card={c} />
        ))}
      </div>
    </div>
  );
}
