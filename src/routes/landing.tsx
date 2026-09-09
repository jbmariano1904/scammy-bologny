import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import "lenis/dist/lenis.css";
import { availableCards, cardsQueryOptions } from "@/lib/cards";
import { useLenisScroll } from "@/components/landing/useLenisScroll";
import { LandingNavbar } from "@/components/landing/LandingNavbar";
import { Hero } from "@/components/landing/Hero";
import { CollectionsMarquee } from "@/components/landing/CollectionsMarquee";
import { LatestDrops } from "@/components/landing/LatestDrops";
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
  }),
  component: LandingPage,
});

function LandingPage() {
  useLenisScroll();
  const { data: allCards } = useSuspenseQuery(cardsQueryOptions());
  const dropsPool = availableCards(allCards);

  return (
    <div className="min-h-screen bg-[#040304] text-foreground">
      <div className="landing-grain z-[400]" aria-hidden="true" />
      <LandingNavbar />
      <Hero allCards={allCards} />
      <div className="relative z-[16] bg-[#040304]">
        <CollectionsMarquee />
        <LatestDrops cards={dropsPool} />
        <VaultClosingBlock />
        <LandingFooter />
      </div>
    </div>
  );
}
