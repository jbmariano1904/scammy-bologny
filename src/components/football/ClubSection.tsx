import { CardItem } from "@/components/CardItem";
import type { Card } from "@/lib/cards";

export function ClubSection({ club, cards }: { club: string; cards: Card[] }) {
  return (
    <section className="relative">
      <div className="sticky top-20 z-20 py-3 surface-glass border-b border-border/60">
        <div className="flex items-center justify-between">
          <h3 className="display-font text-xl md:text-2xl font-extrabold tracking-[-0.02em] text-foreground">
            {club}
          </h3>
          <span className="font-mono text-xs text-muted-foreground">
            {cards.length} piece{cards.length === 1 ? "" : "s"}
          </span>
        </div>
      </div>
      <div className="columns-1 sm:columns-2 lg:columns-3 xl:columns-4 gap-6 py-8">
        {cards.map((c) => (
          <div key={c.id} className="mb-6 break-inside-avoid">
            <CardItem card={c} />
          </div>
        ))}
      </div>
    </section>
  );
}
