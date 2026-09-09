import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import "lenis/dist/lenis.css";
import { availableCards, cardsQueryOptions } from "@/lib/cards";
import { useLenisScroll } from "@/components/landing/useLenisScroll";
import { LandingNavbar } from "@/components/landing/LandingNavbar";
import { Hero } from "@/components/landing/Hero";
import { CollectionsMarquee } from "@/components/landing/CollectionsMarquee";
import { BentoHighlights } from "@/components/landing/BentoHighlights";
import { VaultClosingBlock } from "@/components/landing/VaultClosingBlock";
import { LandingFooter } from "@/components/landing/LandingFooter";

export const Route = createFileRoute("/landing")({
  loader: ({ context: { queryClient } }) => queryClient.ensureQueryData(cardsQueryOptions()),
  head: () => ({
    meta: [
      { title: "Scammy Collectors — The Vault" },
      {
        name: "description",
        content:
          "Real cards, sold direct. Every card in our own vault, verified by hand and shipped in 24h.",
      },
    ],
    links: [
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Archivo:wght@500;600;700;800;900&family=Space+Grotesk:wght@400;500;600&family=JetBrains+Mono:wght@400;500;600;700&display=swap",
      },
    ],
  }),
  component: LandingPage,
});

function LandingPage() {
  useLenisScroll();
  const { data: allCards } = useSuspenseQuery(cardsQueryOptions());
  const bentoPool = availableCards(allCards);
  const caseHit = bentoPool.find((c) => c.is_case_hit);
  const bentoOrdered = caseHit
    ? [caseHit, ...bentoPool.filter((c) => c.id !== caseHit.id)]
    : bentoPool;
  const bentoCards = bentoOrdered.slice(0, 4);

  return (
    <div className="min-h-screen bg-[#040304] text-foreground">
      <div className="landing-grain z-[400]" aria-hidden="true" />
      <LandingNavbar />
      <Hero allCards={allCards} />
      <div className="relative z-[16] bg-[#040304]">
        <CollectionsMarquee />
        <BentoHighlights cards={bentoCards} totalCount={bentoPool.length} />
        <VaultClosingBlock />
        <LandingFooter />
      </div>
    </div>
  );
}
