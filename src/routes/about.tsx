import { createFileRoute, Link } from "@tanstack/react-router";
import { Heart, ShieldCheck, Sparkles, MapPin } from "lucide-react";
import { PageShell } from "@/components/PageShell";
import { Particles } from "@/components/Particles";
import { LogoMark } from "@/components/Logo";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: "About — Scammy Collectors" },
      {
        name: "description",
        content:
          "The story of Scammy Collectors: a trusted Portuguese sports card brand built by collectors, for collectors.",
      },
      { property: "og:title", content: "About Scammy Collectors" },
      {
        property: "og:description",
        content: "A trusted Portuguese collector brand focused on sports cards, Benfica and TCG.",
      },
    ],
  }),
  component: AboutPage,
});

function AboutPage() {
  return (
    <PageShell>
      <section className="relative py-24 px-4 md:px-6 overflow-hidden">
        <Particles count={20} />
        <div className="relative mx-auto max-w-4xl text-center">
          <LogoMark className="h-20 w-20 mx-auto mb-6 pulse-neon rounded-full" />
          <p className="display-font text-xs uppercase tracking-[0.4em] text-neon mb-4">
            Our Story
          </p>
          <h1 className="display-font text-5xl md:text-7xl font-black text-chrome leading-tight">
            Built by <span className="text-neon">collectors</span>.
            <br />
            For collectors.
          </h1>
          <p className="mt-8 text-lg text-muted-foreground leading-relaxed">
            Scammy Collectors started where every great Portuguese story starts — with a love for
            Benfica and a stack of cards on the kitchen table. What began as a personal collection
            grew into a trusted source for serious sports card and TCG collectors across Portugal.
          </p>
        </div>
      </section>

      <section className="px-4 md:px-6 pb-24">
        <div className="mx-auto max-w-5xl">
          <div className="grid gap-6 md:grid-cols-2">
            {[
              {
                icon: Heart,
                title: "Benfica at heart",
                desc: "We bleed red. The deepest Benfica card vault in Portugal — legends, rookies, autos and rare numbered.",
              },
              {
                icon: ShieldCheck,
                title: "Authenticity first",
                desc: "Every card hand-verified. We'd rather lose a sale than ship a fake. Your trust is the whole product.",
              },
              {
                icon: Sparkles,
                title: "Curated, not flooded",
                desc: "We don't list everything. We list what we'd buy ourselves — sharp, clean, chase-worthy.",
              },
              {
                icon: MapPin,
                title: "Made in Portugal",
                desc: "Independent Portuguese brand. Direct contact, fair prices, fast shipping nationwide.",
              },
            ].map((f) => (
              <div key={f.title} className="surface-card rounded-xl p-6">
                <div className="inline-flex h-12 w-12 items-center justify-center rounded-lg bg-[oklch(0.58_0.24_25/0.15)] border border-[oklch(0.58_0.24_25/0.3)] mb-4">
                  <f.icon className="h-5 w-5 text-neon" />
                </div>
                <h3 className="display-font font-bold text-xl text-chrome-bright mb-2">
                  {f.title}
                </h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>

          <div className="mt-16 surface-glass rounded-2xl p-10 text-center border-[oklch(0.58_0.24_25/0.3)]">
            <h3 className="display-font text-2xl md:text-3xl font-bold text-chrome italic">
              "The only thing we're ripping off — is card packs."
            </h3>
            <p className="mt-4 text-sm text-muted-foreground display-font uppercase tracking-[0.4em]">
              — Scammy Collectors
            </p>
            <Link
              to="/contact"
              className="mt-8 inline-flex items-center gap-2 px-6 py-3.5 rounded-md font-semibold btn-neon"
            >
              Get in touch
            </Link>
          </div>
        </div>
      </section>
    </PageShell>
  );
}
