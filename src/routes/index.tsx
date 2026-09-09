import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowRight, ShieldCheck, Truck, Tag, Sparkles, ExternalLink } from "lucide-react";
import { PageShell } from "@/components/PageShell";
import { CardItem } from "@/components/CardItem";
import { SectionHeader } from "@/components/SectionHeader";
import { Particles } from "@/components/Particles";
import { LogoMark } from "@/components/Logo";
import { ShopSearch } from "@/components/ShopSearch";
import { SoldTicker } from "@/components/SoldTicker";
import { TestimonialsStrip } from "@/components/TestimonialsStrip";
import {
  availableCards,
  cardsQueryOptions,
  recentlySold,
  resolveImage,
  VINTED_URL,
} from "@/lib/cards";
import { testimonialsQueryOptions } from "@/lib/testimonials";
import heroBg from "@/assets/hero-bg.png";

export const Route = createFileRoute("/")({
  loader: ({ context: { queryClient } }) => {
    void queryClient.ensureQueryData(testimonialsQueryOptions());
    return queryClient.ensureQueryData(cardsQueryOptions());
  },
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
  component: HomePage,
});

function HomePage() {
  const { data: allCards } = useSuspenseQuery(cardsQueryOptions());
  const { data: testimonials } = useSuspenseQuery(testimonialsQueryOptions());
  const cards = availableCards(allCards);
  const sold = recentlySold(allCards, 12);
  const featured = cards.filter((c) => c.featured).slice(0, 4);
  const latest = cards.filter((c) => c.is_new);
  const benficaCards = cards.filter((c) => c.category === "benfica").slice(0, 3);
  const boxesCases = cards.filter((c) => c.category === "boxes-cases").slice(0, 4);
  const mysteryPacks = cards.filter((c) => c.category === "mystery-packs").slice(0, 4);

  return (
    <PageShell>
      {/* HERO */}
      <section className="relative overflow-hidden -mt-20 pt-20 min-h-[100vh] flex items-center">
        <div className="absolute inset-0">
          <img
            src={heroBg}
            alt=""
            width={1920}
            height={1080}
            className="h-full w-full object-cover opacity-50"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-background/40 via-background/70 to-background" />
          <div className="absolute inset-0 grid-bg opacity-40" />
        </div>
        <Particles count={24} />

        <div className="relative mx-auto max-w-7xl w-full px-4 md:px-6 py-20">
          <div className="max-w-4xl">
            <h1 className="display-font text-5xl md:text-7xl lg:text-8xl font-black leading-[0.95] tracking-tight">
              <span className="text-chrome">Where the only thing</span>
              <br />
              <span className="text-chrome">we're</span>{" "}
              <span className="text-neon italic">ripping off</span>
              <br />
              <span className="text-chrome">is card packs.</span>
            </h1>

            <p className="mt-8 text-lg md:text-xl text-muted-foreground max-w-2xl leading-relaxed">
              Authentic sports cards, Benfica legends, rookies, autos and curated TCG — handpicked
              by collectors, for collectors. Trusted, fair, and obsessed with the chase.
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

            <div className="mt-16 flex flex-wrap gap-8 text-xs uppercase tracking-[0.4em] text-muted-foreground display-font">
              <div className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-neon-bright pulse-neon" />
                100+ CARDS LISTED
              </div>
              <div className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-neon-bright pulse-neon" />
                100% authentic
              </div>
              <div className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-neon-bright pulse-neon" />
                Shipped from Portugal
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FEATURED */}
      <section className="relative py-24 px-4 md:px-6">
        <div className="mx-auto max-w-7xl">
          <div className="flex items-end justify-between mb-10 flex-wrap gap-4">
            <SectionHeader
              eyebrow="Hand-picked"
              title="Featured Drops"
              description="The chase cards. The grails. The ones we hate to let go."
            />
            <Link
              to="/football"
              className="text-sm text-neon hover:text-neon-bright inline-flex items-center gap-1 group"
            >
              View all{" "}
              <ArrowRight className="h-4 w-4 group-hover:translate-x-1 transition-transform" />
            </Link>
          </div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {featured.map((c) => (
              <CardItem key={c.id} card={c} />
            ))}
          </div>
        </div>
      </section>

      {/* BOXES & CASES */}
      {boxesCases.length > 0 && (
        <section className="relative py-24 px-4 md:px-6">
          <div className="mx-auto max-w-7xl">
            <div className="flex items-end justify-between mb-10 flex-wrap gap-4">
              <SectionHeader
                eyebrow="Sealed Product"
                title="Boxes & Cases"
                description="The products that make us dream of pulling the Holy Grail."
              />
              <Link
                to="/boxes-cases"
                className="text-sm text-neon hover:text-neon-bright inline-flex items-center gap-1 group"
              >
                View all{" "}
                <ArrowRight className="h-4 w-4 group-hover:translate-x-1 transition-transform" />
              </Link>
            </div>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {boxesCases.map((c) => (
                <CardItem key={c.id} card={c} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* MYSTERY PACKS */}
      {mysteryPacks.length > 0 && (
        <section className="relative py-24 px-4 md:px-6">
          <div className="mx-auto max-w-7xl">
            <div className="flex items-end justify-between mb-10 flex-wrap gap-4">
              <SectionHeader
                eyebrow="Guaranteed Hits"
                title="Mystery Packs"
                description="Every pack contains a guaranteed hit. The only question is which one you'll find."
              />
              <Link
                to="/mystery-packs"
                className="text-sm text-neon hover:text-neon-bright inline-flex items-center gap-1 group"
              >
                View all{" "}
                <ArrowRight className="h-4 w-4 group-hover:translate-x-1 transition-transform" />
              </Link>
            </div>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {mysteryPacks.map((c) => (
                <CardItem key={c.id} card={c} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* BENFICA SPOTLIGHT */}
      <section className="relative py-24 px-4 md:px-6 overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-[oklch(0.15_0.1_25/0.15)] to-transparent" />
        <div className="absolute inset-0 grid-bg opacity-30" />

        <div className="relative mx-auto max-w-7xl">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full badge-neon mb-4">
                <span className="text-xs font-bold uppercase tracking-[0.4em] display-font">
                  Spotlight
                </span>
              </div>
              <h2 className="display-font text-4xl md:text-6xl font-black text-chrome leading-tight">
                E Pluribus <span className="text-neon">Unum</span>
              </h2>
              <p className="mt-6 text-lg text-muted-foreground leading-relaxed">
                Our heart beats red. From Eusébio tributes to today's Seixal academy stars — we
                curate the deepest Benfica card inventory in Portugal. Legends, current squad,
                rookies, and patch autos and numbered rarities.
              </p>
              <ul className="mt-8 grid grid-cols-2 gap-3 text-sm">
                {["Legends", "Current Squad", "Rookies", "Patch / Auto"].map((tag) => (
                  <li
                    key={tag}
                    className="surface-glass rounded-md px-4 py-3 flex items-center gap-2 border-[oklch(0.58_0.24_25/0.2)]"
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-neon-bright" />
                    <span className="font-medium">{tag}</span>
                  </li>
                ))}
              </ul>
              <Link
                to="/benfica"
                className="mt-8 inline-flex items-center gap-2 px-6 py-3.5 rounded-md font-semibold btn-neon"
              >
                Explore Benfica Vault <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="relative">
              <div className="absolute -inset-8 bg-[oklch(0.58_0.24_25/0.2)] blur-3xl rounded-full" />
              <div className="relative grid grid-cols-3 gap-4">
                {benficaCards.map((c, i) => (
                  <div
                    key={c.id}
                    className={`surface-card rounded-xl overflow-hidden ${
                      i === 1 ? "translate-y-6 float-slow" : ""
                    }`}
                    style={{ animationDelay: `${i * 0.5}s` }}
                  >
                    <img
                      src={resolveImage(c.image_url)}
                      alt={c.title}
                      loading="lazy"
                      width={768}
                      height={1024}
                      className="aspect-[3/4] w-full object-cover"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* LATEST */}
      <section className="relative py-24 px-4 md:px-6">
        <div className="mx-auto max-w-7xl">
          <SectionHeader
            eyebrow="Fresh from the rip"
            title="Latest Arrivals"
            description="New listings drop weekly. Get them before they're gone."
          />
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[...latest, ...cards.slice(0, 1)].slice(0, 4).map((c) => (
              <CardItem key={c.id} card={c} />
            ))}
          </div>
        </div>
      </section>

      {/* SHOP / SEARCH */}
      <ShopSearch cards={cards} />

      {/* RECENTLY SOLD TICKER */}
      <SoldTicker cards={sold} />

      {/* TESTIMONIALS */}
      <TestimonialsStrip items={testimonials.filter((t) => t.is_visible)} />

      {/* WHY US */}
      <section className="relative py-24 px-4 md:px-6">
        <div className="mx-auto max-w-7xl">
          <SectionHeader
            align="center"
            eyebrow="Why Scammy"
            title="Trusted by collectors. Loved by the culture."
          />
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4 mt-12">
            {[
              {
                icon: ShieldCheck,
                title: "100% Authentic",
                desc: "Every card verified. Zero fakes. Zero shortcuts.",
              },
              {
                icon: Tag,
                title: "Fair Prices",
                desc: "Market-priced. No gouging. No games.",
              },
              {
                icon: Sparkles,
                title: "Trusted Seller",
                desc: "5-star reviews from collectors across Portugal.",
              },
              {
                icon: Truck,
                title: "Fast Shipping",
                desc: "Tracked, protected, dispatched in 24h.",
              },
            ].map((f) => (
              <div
                key={f.title}
                className="surface-card rounded-xl p-6 group hover:translate-y-[-4px] transition-transform"
              >
                <div className="inline-flex h-12 w-12 items-center justify-center rounded-lg bg-[oklch(0.58_0.24_25/0.15)] border border-[oklch(0.58_0.24_25/0.3)] mb-4 group-hover:glow-neon transition-shadow">
                  <f.icon className="h-5 w-5 text-neon" />
                </div>
                <h3 className="display-font font-bold text-lg text-chrome-bright mb-2">
                  {f.title}
                </h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="relative py-24 px-4 md:px-6">
        <div className="mx-auto max-w-5xl">
          <div className="surface-glass rounded-3xl p-10 md:p-16 text-center relative overflow-hidden border-[oklch(0.58_0.24_25/0.3)]">
            <div className="absolute inset-0 bg-gradient-to-br from-[oklch(0.58_0.24_25/0.15)] via-transparent to-transparent" />
            <Particles count={10} />
            <div className="relative">
              <LogoMark glow={false} className="h-16 w-16 mx-auto mb-6" />
              <h2 className="display-font text-3xl md:text-5xl font-black text-chrome">
                Ready to start your collection?
              </h2>
              <p className="mt-4 text-muted-foreground max-w-xl mx-auto">
                Browse our full inventory on Vinted or hit us up directly. No bots. No middlemen.
                Just collectors helping collectors.
              </p>
              <div className="mt-8 flex flex-wrap gap-4 justify-center">
                <a
                  href={VINTED_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-md font-semibold btn-neon"
                >
                  Browse Full Inventory <ExternalLink className="h-4 w-4" />
                </a>
                <Link
                  to="/contact"
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-md font-semibold btn-outline-neon"
                >
                  Get in Touch
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </PageShell>
  );
}
