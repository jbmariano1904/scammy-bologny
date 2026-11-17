import { createFileRoute, Link, notFound, redirect, useRouter } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { ArrowLeft } from "lucide-react";
import { PageShell } from "@/components/PageShell";
import { CardDive } from "@/components/card/CardDive";
import { BoxFiche } from "@/components/card/BoxFiche";
import { MysteryFiche } from "@/components/card/MysteryFiche";
import { CardFiche } from "@/components/card/CardFiche";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import {
  displayTitle,
  availableCards,
  cardPlayers,
  cardsQueryOptions,
  recentlySold,
  resolveImage,
  cardLink,
  cardMetaDescription,
  isBuyable,
} from "@/lib/cards";
import { siteSettingsQueryOptions } from "@/lib/siteSettings";
import { isFootballCard, playerStatsQueryOptions } from "@/lib/playerStats";
import { trackCardView } from "@/lib/tracking";
import { setFluidAccentTarget } from "@/lib/fluidAccent";
import { extractAccentColor } from "@/lib/extractAccentColor";
import { cardFormatSpec } from "@/lib/cardFormats";
import { SITE_URL, isPublicCategory } from "@/lib/site";

const CATEGORY_INFO: Record<
  string,
  { label: string; href: "/benfica" | "/football" | "/tcg" | "/boxes-cases" | "/mystery-packs" }
> = {
  benfica: { label: "Benfica", href: "/benfica" },
  football: { label: "Football", href: "/football" },
  tcg: { label: "TCG", href: "/tcg" },
  "boxes-cases": { label: "Boxes & Cases", href: "/boxes-cases" },
  "mystery-packs": { label: "Mystery Packs", href: "/mystery-packs" },
};

function absUrl(url: string): string {
  if (!url) return "";
  if (url.startsWith("http")) return url;
  if (typeof window !== "undefined") return new URL(url, window.location.origin).toString();
  return `${SITE_URL}${url.startsWith("/") ? "" : "/"}${url}`;
}

/** Endereço canónico da carta: sempre o domínio público, seja qual for o host que serviu a página. */
function cardPageUrl(slug: string): string {
  return `${SITE_URL}/card/${slug}`;
}

function ogImageUrl(slug: string): string {
  const base = typeof window !== "undefined" ? window.location.origin : SITE_URL;
  return `${base}/og/card/${slug}`;
}

export const Route = createFileRoute("/card/$slug")({
  loader: async ({ context: { queryClient }, params }) => {
    const [cards, settings] = await Promise.all([
      queryClient.ensureQueryData(cardsQueryOptions()),
      queryClient.ensureQueryData(siteSettingsQueryOptions()),
    ]);
    const card = cards.find((c) => c.slug === params.slug);
    if (!card) throw notFound();
    if (!isPublicCategory(card.category)) throw redirect({ to: "/" });
    // "Player form" renders with the page instead of popping in. Never throws: no table, no block.
    if (isFootballCard(card)) await queryClient.ensureQueryData(playerStatsQueryOptions());
    return { card, storeUrl: settings.vinted.url };
  },
  head: ({ loaderData }) => ({
    meta: loaderData
      ? [
          { title: `${displayTitle(loaderData.card.title)} | Scammy Collectors` },
          { name: "description", content: cardMetaDescription(loaderData.card) },
          {
            property: "og:title",
            content: `${displayTitle(loaderData.card.title)} | Scammy Collectors`,
          },
          { property: "og:description", content: cardMetaDescription(loaderData.card) },
          { property: "og:type", content: "product" },
          { property: "og:url", content: cardPageUrl(loaderData.card.slug) },
          { property: "og:image", content: ogImageUrl(loaderData.card.slug) },
          { property: "og:image:width", content: "1200" },
          { property: "og:image:height", content: "630" },
          ...(!isBuyable(loaderData.card)
            ? []
            : [
                { property: "product:price:amount", content: String(loaderData.card.price) },
                { property: "product:price:currency", content: "EUR" },
              ]),
          { name: "twitter:card", content: "summary_large_image" },
          { name: "twitter:image", content: ogImageUrl(loaderData.card.slug) },
        ]
      : [],
    links: loaderData ? [{ rel: "canonical", href: cardPageUrl(loaderData.card.slug) }] : [],
    scripts: loaderData
      ? [
          {
            type: "application/ld+json",
            children: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "Product",
              name: displayTitle(loaderData.card.title),
              description: loaderData.card.description,
              image: absUrl(loaderData.card.image_url),
              brand: { "@type": "Brand", name: loaderData.card.team || "Scammy Collectors" },
              category: loaderData.card.category,
              // Peça NFS (coleção pessoal) ou já vendida: sem bloco de oferta — não está à
              // venda, não se declara preço nem disponibilidade de compra.
              ...(!isBuyable(loaderData.card)
                ? {}
                : {
                    offers: {
                      "@type": "Offer",
                      price: loaderData.card.price,
                      priceCurrency: "EUR",
                      availability: "https://schema.org/InStock",
                      url: cardLink(loaderData.card, loaderData.storeUrl),
                      seller: { "@type": "Organization", name: "Scammy Collectors" },
                    },
                  }),
            }),
          },
        ]
      : [],
  }),
  notFoundComponent: () => (
    <PageShell>
      <div className="mx-auto max-w-3xl px-6 py-32 text-center">
        <h1 className="display-font text-4xl text-foreground">Card not found</h1>
        <p className="mt-3 text-muted-foreground">This card may have been sold or moved.</p>
        <Link to="/" className="mt-6 inline-flex btn-neon px-6 py-3 rounded-md font-semibold">
          Back home
        </Link>
      </div>
    </PageShell>
  ),
  errorComponent: ({ error }) => (
    <PageShell>
      <div className="mx-auto max-w-3xl px-6 py-32 text-center">
        <h1 className="display-font text-4xl text-foreground">Something went wrong</h1>
        <p className="mt-3 text-muted-foreground">{error.message}</p>
      </div>
    </PageShell>
  ),
  component: CardPage,
});

function CardPage() {
  const { slug } = Route.useParams();
  const { data: allCards } = useSuspenseQuery(cardsQueryOptions());
  const card = allCards.find((c) => c.slug === slug);
  if (!card) throw notFound();
  // Prototype 05's last section is "more from the same player", so prefer those; fall back to
  // the same category when the card has no player (or we have nothing else of theirs).
  const pool = availableCards(allCards).filter((c) => c.id !== card.id);
  const players = cardPlayers(card);
  const samePlayer = pool.filter((c) => cardPlayers(c).some((p) => players.includes(p)));
  const related = (
    samePlayer.length > 0 ? samePlayer : pool.filter((c) => c.category === card.category)
  ).slice(0, 4);
  const categoryInfo = CATEGORY_INFO[card.category];

  const isBox = card.category === "boxes-cases";
  const isPack = card.category === "mystery-packs";
  const diving = card.dive_enabled && card.focal_points.length > 0;
  // Chase pieces: the most expensive cards we actually have from the same set as this box.
  const chasePieces = isBox
    ? availableCards(allCards)
        .filter((c) => c.id !== card.id && !!card.collection && c.collection === card.collection)
        .sort((a, b) => b.price - a.price)
        .slice(0, 6)
    : [];
  // Recent pulls: cards genuinely marked sold, newest first, with their real sale date.
  const recentPulls = isPack ? recentlySold(allCards, 6) : [];

  const router = useRouter();
  const canGoBack = router.history.canGoBack();

  useEffect(() => {
    trackCardView(card.id);
  }, [card.id]);

  // Phase 5: the fluid background's ambient tint herds toward the TCG card's accent color.
  // Brand rule stays intact — this never touches btn-neon/badge colors, only the ambient glow.
  useEffect(() => {
    if (card.category !== "tcg") return;
    if (card.accent_mode === "brand") return;

    let cancelled = false;

    if (card.accent_mode === "manual") {
      if (card.accent_color) setFluidAccentTarget(card.accent_color, card.accent_intensity);
      return () => setFluidAccentTarget(null);
    }

    // auto: the color is extracted and stored when an admin saves the card, so normally it's
    // already here. Visitors never write to the database — if the stored value is missing (card
    // saved before this existed, or extraction failed then), we extract locally just to render
    // this page and throw the result away.
    if (card.accent_color) {
      setFluidAccentTarget(card.accent_color, card.accent_intensity);
    } else {
      extractAccentColor(
        resolveImage(card.image_url),
        cardFormatSpec(card.card_format).artRegion,
      ).then((hex) => {
        if (cancelled || !hex) return;
        setFluidAccentTarget(hex, card.accent_intensity);
      });
    }

    return () => {
      cancelled = true;
      setFluidAccentTarget(null);
    };
  }, [
    card.id,
    card.category,
    card.accent_mode,
    card.accent_color,
    card.accent_intensity,
    card.image_url,
    card.card_format,
  ]);

  return (
    <PageShell>
      <section className="px-4 md:px-6 py-12">
        <div className="mx-auto max-w-7xl">
          <Breadcrumb className="mb-4">
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbLink asChild className="hover:text-neon">
                  <Link to="/">Home</Link>
                </BreadcrumbLink>
              </BreadcrumbItem>
              {categoryInfo && (
                <>
                  <BreadcrumbSeparator />
                  <BreadcrumbItem>
                    <BreadcrumbLink asChild className="hover:text-neon">
                      <Link to={categoryInfo.href}>{categoryInfo.label}</Link>
                    </BreadcrumbLink>
                  </BreadcrumbItem>
                </>
              )}
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage className="max-w-[220px] truncate">
                  {displayTitle(card.title)}
                </BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>

          {canGoBack ? (
            <button
              type="button"
              onClick={() => window.history.back()}
              className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-neon mb-8 transition-colors"
            >
              <ArrowLeft className="h-4 w-4" /> Back
            </button>
          ) : (
            <Link
              to={categoryInfo?.href ?? "/"}
              className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-neon mb-8 transition-colors"
            >
              <ArrowLeft className="h-4 w-4" /> Back to {categoryInfo?.label ?? "Home"}
            </Link>
          )}

          {diving && (
            <div className="-mx-4 mb-12 md:-mx-6">
              <CardDive card={card} />
            </div>
          )}

          {isBox && (
            <div className="-mx-4 md:-mx-6">
              <BoxFiche card={card} chase={chasePieces} />
            </div>
          )}

          {isPack && <MysteryFiche card={card} recentPulls={recentPulls} />}

          {!isBox && !isPack && <CardFiche card={card} related={related} diving={diving} />}
        </div>
      </section>
    </PageShell>
  );
}
