import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, ExternalLink } from "lucide-react";
import { PageShell } from "@/components/PageShell";
import { Particles } from "@/components/Particles";
import { VINTED_URL } from "@/lib/cards";
import cardBenfica from "@/assets/card-benfica-1.jpg";
import cardFootball from "@/assets/card-football-1.jpg";
import cardTcg from "@/assets/card-tcg-lorcana.jpg";

export const Route = createFileRoute("/landing")({
  head: () => ({
    meta: [
      { title: "Scammy Collectors — Premium Sports Cards Portugal" },
      {
        name: "description",
        content:
          "Where the only thing we're ripping off is card packs. Premium Benfica cards, football and TCG.",
      },
    ],
  }),
  component: LandingPage,
});

const stats = [
  { value: "100+", label: "Cards Listed" },
  { value: "100%", label: "Authentic" },
  { value: "24h", label: "Dispatch" },
];

const stack = [
  { img: cardFootball, rotate: "-rotate-6", translate: "translate-x-0 translate-y-6", z: "z-10" },
  { img: cardBenfica, rotate: "rotate-2", translate: "translate-x-20 -translate-y-4", z: "z-20 float-slow" },
  { img: cardTcg, rotate: "rotate-12", translate: "translate-x-40 translate-y-10", z: "z-10" },
];

function LandingPage() {
  return (
    <PageShell hideStickyCta>
      <section className="relative overflow-hidden -mt-20 pt-20 min-h-[100vh] flex items-center">
        <div className="absolute inset-0">
          <div className="absolute inset-0" style={{ background: "var(--gradient-hero)" }} />
          <div className="absolute inset-0 grid-bg opacity-30" />
          <div className="absolute top-1/3 right-[-10%] h-[500px] w-[500px] rounded-full bg-[oklch(0.58_0.24_25/0.18)] blur-[120px]" />
        </div>
        <Particles count={20} />

        <div className="relative mx-auto max-w-7xl w-full px-4 md:px-6 py-20">
          <div className="grid lg:grid-cols-[1.05fr_0.95fr] gap-16 items-center">
            <div className="max-w-xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full badge-neon mb-6">
                <span className="h-1.5 w-1.5 rounded-full bg-neon-bright pulse-neon" />
                <span className="display-font text-xs uppercase tracking-[0.3em]">
                  Shipping from Portugal
                </span>
              </div>

              <h1 className="display-font text-5xl md:text-7xl font-black leading-[0.95] tracking-tight">
                <span className="text-chrome">Built for</span>
                <br />
                <span className="text-neon italic">the chase.</span>
              </h1>

              <p className="mt-8 text-lg md:text-xl text-muted-foreground leading-relaxed">
                Where the only thing we're ripping off is card packs. Authentic sports cards,
                Benfica legends, rookies and curated TCG — handpicked by collectors, for
                collectors.
              </p>

              <div className="mt-10 flex flex-wrap gap-4">
                <Link
                  to="/benfica"
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-md font-semibold btn-neon"
                >
                  Shop Now <ArrowRight className="h-4 w-4" />
                </Link>
                <a
                  href={VINTED_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-md font-semibold btn-chrome"
                >
                  Browse Vinted <ExternalLink className="h-4 w-4" />
                </a>
                <Link
                  to="/contact"
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-md font-semibold btn-outline-neon"
                >
                  Sell to Us
                </Link>
              </div>

              <div className="mt-16 grid grid-cols-3 gap-4 max-w-md">
                {stats.map((s) => (
                  <div key={s.label} className="surface-glass rounded-lg px-4 py-3 text-center">
                    <p className="display-font text-2xl font-black text-chrome-bright">
                      {s.value}
                    </p>
                    <p className="mt-1 text-[10px] uppercase tracking-widest text-muted-foreground">
                      {s.label}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="relative hidden lg:block h-[480px]">
              <div className="absolute -inset-10 bg-[oklch(0.58_0.24_25/0.15)] blur-3xl rounded-full" />
              {stack.map((c, i) => (
                <div
                  key={i}
                  className={`absolute w-56 aspect-[3/4] surface-card scan-line rounded-2xl overflow-hidden ${c.rotate} ${c.translate} ${c.z}`}
                >
                  <img
                    src={c.img}
                    alt=""
                    width={448}
                    height={597}
                    className="h-full w-full object-cover"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </PageShell>
  );
}
