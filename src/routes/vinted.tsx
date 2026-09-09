import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ExternalLink, Star, Package, MessageCircle } from "lucide-react";
import { PageShell } from "@/components/PageShell";
import { CardItem } from "@/components/CardItem";
import { SectionHeader } from "@/components/SectionHeader";
import { Particles } from "@/components/Particles";
import { cardsQueryOptions, VINTED_URL } from "@/lib/cards";

export const Route = createFileRoute("/vinted")({
  loader: ({ context: { queryClient } }) => queryClient.ensureQueryData(cardsQueryOptions()),
  head: () => ({
    meta: [
      { title: "Vinted Store — Scammy Collectors" },
      {
        name: "description",
        content:
          "Browse our full inventory of sports cards and TCG on Vinted. Trusted Portuguese seller.",
      },
      { property: "og:title", content: "Scammy Collectors on Vinted" },
      { property: "og:description", content: "Full inventory live on Vinted." },
    ],
  }),
  component: VintedPage,
});

function VintedPage() {
  const { data: cards } = useSuspenseQuery(cardsQueryOptions());

  return (
    <PageShell>
      <section className="relative py-20 px-4 md:px-6 overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-[oklch(0.2_0.18_25/0.25)] via-transparent to-transparent" />
        <Particles count={15} />

        <div className="relative mx-auto max-w-5xl text-center">
          <p className="display-font text-xs uppercase tracking-[0.4em] text-neon mb-4">
            Live Inventory
          </p>
          <h1 className="display-font text-5xl md:text-7xl font-black text-foreground leading-tight">
            Shop our full <span className="text-neon">Vinted</span> store
          </h1>
          <p className="mt-6 text-lg text-muted-foreground max-w-2xl mx-auto">
            Every card we have, live on Vinted. Buyer protection, fast shipping, 5-star reviews —
            the safest way to buy from us.
          </p>

          <div className="mt-10 flex flex-wrap gap-4 justify-center">
            <a
              href={VINTED_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-8 py-4 rounded-md font-bold text-lg btn-neon"
            >
              View Full Inventory on Vinted <ExternalLink className="h-5 w-5" />
            </a>
          </div>

          <div className="mt-12 grid grid-cols-3 gap-4 max-w-2xl mx-auto">
            {[
              { icon: Star, label: "5.0", sub: "Seller rating" },
              { icon: Package, label: "100+", sub: "Cards listed" },
              { icon: MessageCircle, label: "100%", sub: "Response rate" },
            ].map((s) => (
              <div key={s.sub} className="surface-glass rounded-xl p-5 text-center">
                <s.icon className="h-5 w-5 text-neon mx-auto mb-2" />
                <p className="font-mono text-2xl font-black text-chrome-bright">{s.label}</p>
                <p className="text-[10px] uppercase tracking-[0.4em] text-muted-foreground mt-1 display-font">
                  {s.sub}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="px-4 md:px-6 pb-24">
        <div className="mx-auto max-w-7xl">
          <SectionHeader title="Listings preview" eyebrow="Direct from our store" />
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {cards.map((c) => (
              <CardItem key={c.id} card={c} />
            ))}
          </div>

          <div className="mt-16 surface-glass rounded-2xl p-10 text-center border-[oklch(0.58_0.24_25/0.3)]">
            <h3 className="display-font text-2xl md:text-3xl font-bold text-foreground">
              That's just a taste.
            </h3>
            <p className="mt-3 text-muted-foreground">
              See the full collection — hundreds more cards live on Vinted right now.
            </p>
            <a
              href={VINTED_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-6 inline-flex items-center gap-2 px-6 py-3.5 rounded-md font-semibold btn-neon"
            >
              Open Vinted Store <ExternalLink className="h-4 w-4" />
            </a>
          </div>
        </div>
      </section>
    </PageShell>
  );
}
