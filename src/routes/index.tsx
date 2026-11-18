import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import "lenis/dist/lenis.css";
import { availableCards, cardsQueryOptions } from "@/lib/cards";
import { useLenisScroll } from "@/components/landing/useLenisScroll";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { BundleDock } from "@/components/BundleDock";
import { Hero } from "@/components/landing/Hero";
import { CollectionsMarquee } from "@/components/landing/CollectionsMarquee";
import { LatestDrops } from "@/components/landing/LatestDrops";
import { PullOfTheWeek } from "@/components/landing/PullOfTheWeek";
import { HotRightNow } from "@/components/landing/HotRightNow";
import { NextDrop } from "@/components/landing/NextDrop";
import { FromYourClub } from "@/components/landing/FromYourClub";
import { VaultClosingBlock } from "@/components/landing/VaultClosingBlock";
import { SITE_URL } from "@/lib/site";

const DESCRIPTION =
  "Real cards, sold direct. Every card in our own vault, verified by hand and shipped with care.";

export const Route = createFileRoute("/")({
  loader: ({ context: { queryClient } }) => queryClient.ensureQueryData(cardsQueryOptions()),
  head: () => ({
    meta: [
      { title: "Scammy Collectors | Sports Cards & TCG" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "Scammy Collectors | Sports Cards & TCG" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { property: "og:url", content: SITE_URL },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "Scammy Collectors | Sports Cards & TCG" },
      { name: "twitter:description", content: DESCRIPTION },
    ],
    links: [{ rel: "canonical", href: SITE_URL }],
  }),
  component: HomePage,
});

/**
 * The 3D-logo landing is the homepage. It doesn't use PageShell: the hero owns the whole
 * viewport and its own WebGL scene, so the shared Navbar and Footer are placed by hand around
 * it. FluidBackground is deliberately not mounted on this route — see __root.tsx.
 */
function HomePage() {
  useLenisScroll();
  const { data: allCards } = useSuspenseQuery(cardsQueryOptions());
  const dropsPool = availableCards(allCards);

  return (
    <div className="min-h-screen bg-[#040304] text-foreground">
      <div className="landing-grain z-[400]" aria-hidden="true" />
      <Navbar />
      <Hero allCards={allCards} />
      <div className="relative z-[16] bg-[#040304]">
        <CollectionsMarquee />
        <NextDrop />
        <LatestDrops cards={dropsPool} />
        <FromYourClub cards={dropsPool} />
        <HotRightNow cards={dropsPool} />
        <PullOfTheWeek />
        <VaultClosingBlock />
      </div>
      {/* Outside the opaque block: the footer is transparent on every route and sits on whatever
          the page background is, so it reads the same here as it does over the fluid elsewhere. */}
      <div className="relative z-[16]">
        <Footer />
      </div>
      <BundleDock />
    </div>
  );
}
