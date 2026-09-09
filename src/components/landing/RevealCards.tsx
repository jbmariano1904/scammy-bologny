import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { cardParallel, resolveImage, type Card } from "@/lib/cards";
import { SectionHeader } from "@/components/SectionHeader";
import { Reveal } from "./Reveal";

function RevealCard({ card, index }: { card: Card; index: number }) {
  const parallel = cardParallel(card);

  return (
    <Reveal index={index}>
      <Link
        to="/card/$slug"
        params={{ slug: card.slug }}
        className="group relative block aspect-[3/4] overflow-hidden rounded-xl border border-border/70 surface-card"
      >
        <img
          src={resolveImage(card.image_url)}
          alt={card.title}
          width={480}
          height={640}
          className="h-full w-full object-cover transition-transform duration-[800ms] [transition-timing-function:cubic-bezier(.22,1,.28,1)] group-hover:scale-105 group-hover:-translate-y-[2%]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[oklch(0.05_0.005_20)] via-[oklch(0.05_0.005_20)/0.35] to-transparent" />

        <div className="absolute inset-x-0 bottom-0 p-4 transition-opacity duration-200 group-hover:opacity-0">
          <p className="font-landing-mono text-[10px] uppercase tracking-widest text-muted-foreground">
            {card.collection ?? card.team}
          </p>
          <h3 className="font-landing-heading font-bold leading-tight text-foreground">
            {card.title}
          </h3>
        </div>

        <div
          className="absolute inset-x-0 bottom-0 translate-y-full bg-[oklch(0.08_0.005_20/0.96)] backdrop-blur-xl border-t border-[oklch(0.58_0.24_25/0.25)] p-4 transition-transform duration-[800ms] [transition-timing-function:cubic-bezier(.22,1,.28,1)] group-hover:translate-y-0"
        >
          <p className="font-landing-mono text-[10px] uppercase tracking-widest text-muted-foreground">
            {card.collection ?? card.team}
          </p>
          <h3 className="font-landing-heading mb-3 font-bold leading-tight text-foreground">
            {card.title}
          </h3>
          <dl className="font-landing-mono grid grid-cols-2 gap-x-3 gap-y-1.5 text-[11px] uppercase tracking-wide">
            {parallel && (
              <>
                <dt className="text-muted-foreground">Parallel</dt>
                <dd className="text-right text-foreground">{parallel}</dd>
              </>
            )}
            {card.card_number && (
              <>
                <dt className="text-muted-foreground">Number</dt>
                <dd className="text-right text-foreground">{card.card_number}</dd>
              </>
            )}
            {card.condition && (
              <>
                <dt className="text-muted-foreground">Condition</dt>
                <dd className="text-right text-foreground">{card.condition}</dd>
              </>
            )}
          </dl>
          <div className="mt-3 flex items-center justify-between">
            <span className="font-landing-mono text-lg font-bold text-neon">€{card.price}</span>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-neon">
              View & buy <ArrowRight className="h-3 w-3" />
            </span>
          </div>
        </div>
      </Link>
    </Reveal>
  );
}

export function RevealCards({ cards }: { cards: Card[] }) {
  if (cards.length === 0) return null;

  return (
    <section className="relative py-24 px-4 md:px-6">
      <div className="mx-auto max-w-7xl">
        <SectionHeader
          eyebrow="The details matter"
          title="Grail Specs"
          description="Hover for parallel, numbering, condition and price."
        />
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {cards.slice(0, 4).map((card, i) => (
            <RevealCard key={card.id} card={card} index={i} />
          ))}
        </div>
      </div>
    </section>
  );
}
