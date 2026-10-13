import { resolveImage, type Card, squish } from "@/lib/cards";
import { SectionHeader } from "@/components/SectionHeader";
import { Reveal } from "./Reveal";

export function RecentSales({ cards }: { cards: Card[] }) {
  if (cards.length === 0) return null;

  return (
    <section className="relative py-24 px-4 md:px-6">
      <div className="mx-auto max-w-4xl">
        <SectionHeader eyebrow="Just ripped" title="Recently Sold" />
        <div className="flex flex-col divide-y divide-border/60 rounded-xl border border-border/60 surface-card">
          {cards.slice(0, 6).map((card, i) => (
            <Reveal key={card.id} index={i}>
              <div className="flex items-center gap-4 px-5 py-4">
                <img
                  src={resolveImage(card.image_url)}
                  alt={squish(card.title)}
                  width={56}
                  height={74}
                  className="h-[74px] w-14 shrink-0 rounded-md object-cover border border-border/60"
                />
                <div className="min-w-0 flex-1">
                  <p className="font-landing-heading truncate font-semibold text-foreground">
                    {card.title}
                  </p>
                  <p className="font-landing-mono text-[11px] uppercase tracking-widest text-muted-foreground">
                    {card.collection ?? card.team}
                  </p>
                </div>
                <span className="font-landing-mono shrink-0 text-lg font-bold text-foreground">
                  €{card.price}
                </span>
                <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-emerald-500/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-emerald-400">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  Sold
                </span>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
