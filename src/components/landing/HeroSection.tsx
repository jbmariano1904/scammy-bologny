import { useRef } from "react";
import { Link } from "@tanstack/react-router";
import { motion, useScroll, useTransform } from "motion/react";
import { ArrowRight, ExternalLink } from "lucide-react";
import { getShopEntry, type Card } from "@/lib/cards";
import { useSiteSettings } from "@/lib/siteSettings";
import { HeroShader } from "./HeroShader";
import { HeroCards } from "./HeroCards";

const stats = ["100+ CARDS VERIFIED", "SHIPPED FROM PORTUGAL", "TRACKED DISPATCH"];

export function HeroSection({ cards }: { cards: Card[] }) {
  const sectionRef = useRef<HTMLElement>(null);
  const shopEntry = getShopEntry(useSiteSettings().vinted.url);

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start start", "end start"],
  });
  const titleY = useTransform(scrollYProgress, [0, 1], [0, -120]);
  const titleOpacity = useTransform(scrollYProgress, [0, 0.8], [1, 0]);
  const cardsY = useTransform(scrollYProgress, [0, 1], [0, 60]);

  return (
    <section
      ref={sectionRef}
      className="relative -mt-20 flex min-h-[100vh] items-center overflow-hidden pt-20"
    >
      <HeroShader className="absolute inset-0" />
      <div className="absolute inset-0 bg-gradient-to-r from-background via-background/55 to-transparent" />
      <div className="absolute inset-0 bg-gradient-to-t from-background via-transparent to-background/40" />

      <div className="relative mx-auto grid w-full max-w-7xl gap-12 px-4 py-20 md:px-6 lg:grid-cols-2 lg:items-center lg:gap-8">
        <motion.div style={{ y: titleY, opacity: titleOpacity }} className="max-w-xl">
          <h1 className="font-landing-heading text-5xl font-black uppercase leading-[0.98] tracking-tight text-foreground md:text-6xl lg:text-7xl">
            Where the only
            <br />
            thing
            <br />
            we're <span className="landing-neon-text italic">ripping off</span>
            <br />
            is card packs.
          </h1>

          <p className="font-landing-body mt-8 max-w-md text-lg leading-relaxed text-muted-foreground">
            Every card in this vault is ours — no middlemen, no marketplace noise. Verified by hand,
            shot front and back, shipped with care.
          </p>

          <div className="mt-10 flex flex-wrap gap-4">
            <Link
              to="/"
              hash="shop"
              className="font-landing-body inline-flex items-center gap-2 rounded-md px-6 py-3.5 font-semibold btn-neon"
            >
              Shop Now <ArrowRight className="h-4 w-4" />
            </Link>
            <a
              href={shopEntry.href}
              target={shopEntry.external ? "_blank" : undefined}
              rel={shopEntry.external ? "noopener noreferrer" : undefined}
              className="font-landing-body inline-flex items-center gap-2 rounded-md px-6 py-3.5 font-semibold btn-outline-neon"
            >
              Browse Vinted <ExternalLink className="h-4 w-4" />
            </a>
          </div>

          <div className="font-landing-mono mt-14 flex flex-wrap items-center gap-3 text-[11px] uppercase tracking-widest text-muted-foreground">
            {stats.map((stat, i) => (
              <span key={stat} className="flex items-center gap-3">
                {i > 0 && <span className="h-1 w-1 rounded-full bg-[var(--neon-bright)]" />}
                {stat}
              </span>
            ))}
          </div>
        </motion.div>

        <motion.div style={{ y: cardsY }} className="relative h-[420px] md:h-[520px] lg:h-[560px]">
          <HeroCards cards={cards} />
        </motion.div>
      </div>
    </section>
  );
}
