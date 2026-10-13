import { useRef } from "react";
import { motion, useScroll, useTransform } from "motion/react";
import { resolveImage, type Card, squish } from "@/lib/cards";
import { SectionHeader } from "@/components/SectionHeader";
import { Reveal } from "./Reveal";

const steps = [
  {
    n: "01",
    bad: "Fakes and reprints",
    good: "Inspected by hand — under raking light and a loupe, every time.",
  },
  {
    n: "02",
    bad: "Catalog photos",
    good: "Photographed front and back. This exact copy, not a stock shot.",
  },
  {
    n: "03",
    bad: "Envelope and a prayer",
    good: "Catalogued, sleeved and protected before it ever leaves the vault.",
  },
  {
    n: "04",
    bad: "Weeks of waiting",
    good: "Shipped fast, fully tracked, door to door.",
  },
];

export function ProcessSticky({ card }: { card?: Card }) {
  const sectionRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: sectionRef, offset: ["start end", "end start"] });
  const rotate = useTransform(scrollYProgress, [0, 1], [-8, 8]);

  return (
    <section ref={sectionRef} className="relative py-24 px-4 md:px-6">
      <div className="mx-auto max-w-7xl">
        <SectionHeader
          eyebrow="Our process"
          title="Every card, prepared by hand"
          description="No graders. No third parties. We do this ourselves, every single time."
        />

        <div className="grid gap-12 lg:grid-cols-2 lg:gap-16">
          {card && (
            <div className="lg:sticky lg:top-32 lg:self-start">
              <motion.div
                style={{ rotate }}
                className="landing-rim scan-line surface-card mx-auto w-full max-w-sm overflow-hidden rounded-xl"
              >
                <img
                  src={resolveImage(card.image_url)}
                  alt={squish(card.title)}
                  width={480}
                  height={640}
                  className="aspect-[3/4] w-full object-cover"
                />
              </motion.div>
            </div>
          )}

          <div className="flex flex-col gap-10">
            {steps.map((step, i) => (
              <Reveal key={step.n} index={i}>
                <div className="flex gap-5">
                  <span className="font-landing-mono shrink-0 text-3xl font-bold text-neon">
                    {step.n}
                  </span>
                  <div>
                    <p className="font-landing-mono text-sm text-muted-foreground line-through decoration-2">
                      {step.bad}
                    </p>
                    <p className="font-landing-body mt-1 text-lg text-foreground">{step.good}</p>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
