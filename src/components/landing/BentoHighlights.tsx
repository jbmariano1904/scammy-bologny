import { Link } from "@tanstack/react-router";
import { resolveImage, type Card, squish } from "@/lib/cards";
import { SectionHeader } from "@/components/SectionHeader";
import { Reveal } from "./Reveal";

function BentoCell({
  card,
  className,
  beam,
  flag,
}: {
  card: Card;
  className: string;
  beam?: boolean;
  flag?: string;
}) {
  return (
    <Link
      to="/card/$slug"
      params={{ slug: card.slug }}
      className={`group relative block overflow-hidden rounded-lg border border-white/[0.12] transition-[transform,border-color,box-shadow] duration-[600ms] hover:-translate-y-[3px] hover:border-[rgba(255,45,26,.45)] hover:shadow-[0_0_34px_rgba(255,45,26,.15)] ${
        beam ? "landing-beam" : ""
      } ${className}`}
    >
      {flag && (
        <span className="font-landing-mono absolute left-3.5 top-3.5 z-10 rounded-full bg-[rgba(255,45,26,.9)] px-[11px] py-[5px] text-[8px] font-semibold uppercase tracking-[0.22em] text-white shadow-[0_0_18px_rgba(255,45,26,.5)]">
          {flag}
        </span>
      )}
      <div className="relative h-full w-full overflow-hidden rounded-lg bg-[#0a0708]">
        {/* blurred fill so the frame never feels empty, without cropping the real artwork */}
        <img
          src={resolveImage(card.image_url)}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 h-full w-full scale-125 object-cover opacity-40 blur-2xl"
        />
        <div className="absolute inset-0 bg-[#040304]/55" />
        <img
          src={resolveImage(card.image_url)}
          alt={squish(card.title)}
          width={640}
          height={853}
          className="absolute inset-0 h-full w-full object-contain p-4 drop-shadow-[0_20px_40px_rgba(0,0,0,.7)] transition-transform duration-[1200ms] [transition-timing-function:cubic-bezier(.22,1,.36,1)] group-hover:scale-105 md:p-5"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#040304] via-transparent to-transparent [background-image:linear-gradient(180deg,transparent_58%,rgba(4,3,4,.92))]" />
        <div className="absolute bottom-0 left-0 right-0 p-5">
          <h3 className="font-landing-body text-sm font-medium text-foreground">{card.title}</h3>
          <p className="font-landing-mono mt-1 text-[9.5px] uppercase tracking-[0.22em] text-[#6d6465]">
            {card.collection ?? card.team}
          </p>
        </div>
        <div className="font-landing-mono absolute top-3.5 right-3.5 rounded-full border border-white/[0.12] bg-[rgba(4,3,4,.72)] px-3 py-1.5 text-xs backdrop-blur-sm">
          €{card.price}
        </div>
      </div>
    </Link>
  );
}

export function BentoHighlights({ cards, totalCount }: { cards: Card[]; totalCount: number }) {
  const main = cards.find((c) => c.is_case_hit) ?? cards[0];
  const rest = cards.filter((c) => c.id !== main?.id).slice(0, 3);
  const [normalA, normalB, wide] = rest;

  if (!main) return null;

  return (
    <section className="relative z-[16] bg-[#040304] px-6 py-24 md:px-10 md:py-[110px]">
      <div className="mx-auto max-w-[1400px]">
        <SectionHeader
          eyebrow="New drops"
          title="Latest drops"
          description="Print, cut, surface and — on graded pieces — the serial number. Only what passes makes the catalogue."
        />

        <div className="grid grid-cols-2 gap-3 [grid-auto-rows:206px] md:grid-cols-4">
          <Reveal index={0} className="col-span-1 row-span-2">
            <BentoCell
              card={main}
              className="h-full"
              beam={main.is_case_hit}
              flag={main.is_case_hit ? "Case hit" : undefined}
            />
          </Reveal>

          <Reveal index={1} className="col-span-1">
            <div className="flex h-full flex-col justify-between rounded-lg border border-white/[0.12] bg-gradient-to-b from-white/[0.05] to-white/[0.012] px-6 py-6">
              <span className="font-landing-heading text-[clamp(26px,2.6vw,40px)] font-medium leading-[1.05] tracking-[-.03em] text-chrome">
                {totalCount}+<br />
                pieces
              </span>
              <span className="font-landing-body text-xs leading-relaxed text-[#a49a9b]">
                Authenticated one by one, shot front and back.
              </span>
            </div>
          </Reveal>

          {normalA && (
            <Reveal index={2} className="col-span-1">
              <BentoCell card={normalA} className="h-full" />
            </Reveal>
          )}

          {normalB && (
            <Reveal index={3} className="col-span-1">
              <BentoCell card={normalB} className="h-full" />
            </Reveal>
          )}

          {wide && (
            <Reveal index={4} className="col-span-2">
              <BentoCell card={wide} className="h-full" />
            </Reveal>
          )}
        </div>
      </div>
    </section>
  );
}
