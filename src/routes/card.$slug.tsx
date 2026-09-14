import { createFileRoute, Link, notFound, useRouter } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { ArrowLeft, ExternalLink, ShieldCheck, Truck } from "lucide-react";
import { PageShell } from "@/components/PageShell";
import { CardDive } from "@/components/card/CardDive";
import { BoxFiche } from "@/components/card/BoxFiche";
import { MysteryFiche } from "@/components/card/MysteryFiche";
import { CardItem } from "@/components/CardItem";
import { SectionHeader } from "@/components/SectionHeader";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import {
  availableCards,
  badgeToneClasses,
  cardBadges,
  cardParallel,
  cardPlayers,
  cardQuantity,
  cardsQueryOptions,
  cardLink,
  cardTeams,
  recentlySold,
  resolveImage,
  VINTED_URL,
} from "@/lib/cards";
import { trackCardView, trackVintedClick } from "@/lib/tracking";
import { setFluidAccentTarget } from "@/lib/fluidAccent";
import { extractAccentColor } from "@/lib/extractAccentColor";

const SITE_ORIGIN = "https://scammycollectors.lovable.app";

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
  return `${SITE_ORIGIN}${url.startsWith("/") ? "" : "/"}${url}`;
}

function ogImageUrl(slug: string): string {
  const base = typeof window !== "undefined" ? window.location.origin : SITE_ORIGIN;
  return `${base}/og/card/${slug}`;
}

export const Route = createFileRoute("/card/$slug")({
  loader: async ({ context: { queryClient }, params }) => {
    const cards = await queryClient.ensureQueryData(cardsQueryOptions());
    const card = cards.find((c) => c.slug === params.slug);
    if (!card) throw notFound();
    return { card };
  },
  head: ({ loaderData }) => ({
    meta: loaderData
      ? [
          { title: `${loaderData.card.title} — Scammy Collectors` },
          { name: "description", content: loaderData.card.description },
          { property: "og:title", content: loaderData.card.title },
          { property: "og:description", content: loaderData.card.description },
          { property: "og:type", content: "product" },
          { property: "og:image", content: ogImageUrl(loaderData.card.slug) },
          { property: "og:image:width", content: "1200" },
          { property: "og:image:height", content: "630" },
          ...(loaderData.card.is_nfs
            ? []
            : [
                { property: "product:price:amount", content: String(loaderData.card.price) },
                { property: "product:price:currency", content: "EUR" },
              ]),
          { name: "twitter:card", content: "summary_large_image" },
          { name: "twitter:image", content: ogImageUrl(loaderData.card.slug) },
        ]
      : [],
    scripts: loaderData
      ? [
          {
            type: "application/ld+json",
            children: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "Product",
              name: loaderData.card.title,
              description: loaderData.card.description,
              image: absUrl(loaderData.card.image_url),
              brand: { "@type": "Brand", name: loaderData.card.team || "Scammy Collectors" },
              category: loaderData.card.category,
              // Peça NFS (coleção pessoal): sem bloco de oferta — não está à
              // venda, não se declara preço nem disponibilidade de compra.
              ...(loaderData.card.is_nfs
                ? {}
                : {
                    offers: {
                      "@type": "Offer",
                      price: loaderData.card.price,
                      priceCurrency: "EUR",
                      availability: "https://schema.org/InStock",
                      url: loaderData.card.vinted_url || VINTED_URL,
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

function InfoTile({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  if (!value) return null;
  return (
    <div className="surface-glass rounded-md p-3">
      <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground display-font mb-1.5">
        {label}
      </p>
      <p className={`text-sm font-semibold text-foreground ${mono ? "font-mono" : ""}`}>{value}</p>
    </div>
  );
}

function CardPage() {
  const { slug } = Route.useParams();
  const { data: allCards } = useSuspenseQuery(cardsQueryOptions());
  const card = allCards.find((c) => c.slug === slug);
  if (!card) throw notFound();
  const related = availableCards(allCards)
    .filter((c) => c.id !== card.id && c.category === card.category)
    .slice(0, 3);
  const categoryInfo = CATEGORY_INFO[card.category];

  const isBox = card.category === "boxes-cases";
  const isPack = card.category === "mystery-packs";
  // Chase pieces: the most expensive cards we actually have from the same set as this box.
  const chasePieces = isBox
    ? availableCards(allCards)
        .filter((c) => c.id !== card.id && !!card.collection && c.collection === card.collection)
        .sort((a, b) => b.price - a.price)
        .slice(0, 6)
    : [];
  // Recent pulls: cards genuinely marked sold, newest first, with their real sale date.
  const recentPulls = isPack ? recentlySold(allCards, 6) : [];

  const buyUrl = cardLink(card);
  const usingVintedFallback = !card.vinted_url || card.vinted_url.trim() === "";

  const gallery = [card.image_url, ...(card.extra_images ?? []).filter(Boolean)];
  const [activeImg, setActiveImg] = useState(0);
  const parallel = cardParallel(card);
  const badges = cardBadges(card);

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
      extractAccentColor(resolveImage(card.image_url)).then((hex) => {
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
                <BreadcrumbPage className="max-w-[220px] truncate">{card.title}</BreadcrumbPage>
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

          {card.dive_enabled && card.focal_points.length > 0 && (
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

          {!isBox && !isPack && (
            <div className="grid lg:grid-cols-2 gap-12">
              <div className="relative">
                <div className="absolute -inset-8 bg-[oklch(0.58_0.24_25/0.25)] blur-3xl rounded-full" />
                <div className="relative surface-card rounded-2xl overflow-hidden scan-line">
                  <img
                    src={resolveImage(gallery[activeImg] ?? card.image_url)}
                    alt={card.title}
                    width={768}
                    height={1024}
                    className="w-full h-auto"
                  />
                </div>
                {gallery.length > 1 && (
                  <div className="relative mt-4 grid grid-cols-5 gap-2">
                    {gallery.map((src, i) => (
                      <button
                        key={i}
                        onClick={() => setActiveImg(i)}
                        className={`aspect-[3/4] rounded-md overflow-hidden border-2 transition-colors ${
                          i === activeImg
                            ? "border-[var(--neon)]"
                            : "border-border hover:border-[oklch(0.58_0.24_25/0.5)]"
                        }`}
                        aria-label={`View photo ${i + 1}`}
                      >
                        <img
                          src={resolveImage(src)}
                          alt=""
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <p className="display-font text-xs uppercase tracking-[0.22em] text-neon mb-3">
                  {[cardTeams(card).join(", ") || card.team, card.subcategory, card.collection]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                <h1 className="display-font text-3xl md:text-5xl font-black text-foreground leading-tight">
                  {card.title}
                </h1>
                {card.card_number && (
                  <p className="font-mono mt-2 text-sm text-muted-foreground">
                    № <span className="text-foreground">{card.card_number}</span>
                  </p>
                )}

                <div className="mt-6 flex flex-wrap gap-2">
                  {badges.map((badge) => (
                    <span
                      key={badge.key}
                      className={`px-3 py-1 rounded text-xs font-bold uppercase tracking-[0.18em] border ${badgeToneClasses[badge.tier]}`}
                    >
                      {badge.label}
                    </span>
                  ))}
                  {card.subcategory && (
                    <span
                      className={`px-3 py-1 rounded text-xs font-bold uppercase tracking-[0.18em] border ${badgeToneClasses.common}`}
                    >
                      {card.subcategory}
                    </span>
                  )}
                  {card.collection && (
                    <span
                      className={`px-3 py-1 rounded text-xs font-bold uppercase tracking-[0.18em] border ${badgeToneClasses.common}`}
                    >
                      {card.collection}
                    </span>
                  )}
                </div>

                {card.is_nfs ? (
                  <div className="mt-8 surface-glass rounded-xl p-6 border-border">
                    <span className="inline-flex items-center rounded-md border border-border px-4 py-2 text-xs font-bold uppercase tracking-[0.22em] text-muted-foreground">
                      Not for sale
                    </span>
                  </div>
                ) : (
                  <div className="mt-8 surface-glass rounded-xl p-6 border-[oklch(0.58_0.24_25/0.2)]">
                    <p className="text-xs uppercase tracking-[0.22em] text-muted-foreground display-font mb-2">
                      Price
                    </p>
                    <p className="font-mono text-neon-crisp text-5xl font-black">€{card.price}</p>
                  </div>
                )}

                <p className="mt-8 text-muted-foreground leading-relaxed">{card.description}</p>

                <div className="mt-8 grid sm:grid-cols-2 gap-3">
                  <InfoTile
                    label="Available"
                    value={`${cardQuantity(card)} unit${cardQuantity(card) > 1 ? "s" : ""}`}
                  />
                  {cardPlayers(card).length > 0 && (
                    <InfoTile label="Players" value={cardPlayers(card).join(", ")} />
                  )}
                  {cardTeams(card).length > 0 && (
                    <InfoTile label="Clubs" value={cardTeams(card).join(", ")} />
                  )}
                  {card.competitions?.length > 0 && (
                    <InfoTile label="Competitions" value={card.competitions.join(", ")} />
                  )}
                  {card.condition && <InfoTile label="Condition" value={card.condition} />}
                  {parallel && <InfoTile label="Card type / parallel" value={parallel} />}
                  {card.patch_type && <InfoTile label="Patch" value={card.patch_type} />}
                  {card.is_numbered && (
                    <InfoTile label="Numbered" value={card.card_number || "Numbered card"} mono />
                  )}
                  {card.is_graded && (
                    <InfoTile
                      label="Grading"
                      value={[
                        card.grading_company,
                        card.grade_value,
                        card.certification_number && `Cert ${card.certification_number}`,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                      mono
                    />
                  )}
                </div>

                {!card.is_nfs && (
                  <div className="mt-8 flex flex-wrap gap-3">
                    <a
                      href={buyUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => trackVintedClick(card.id)}
                      className="flex-1 min-w-[200px] inline-flex items-center justify-center gap-2 px-6 py-4 rounded-md font-bold btn-neon"
                    >
                      {usingVintedFallback ? "Browse on Vinted" : "Buy on Vinted"}
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  </div>
                )}

                <div className="mt-8 grid grid-cols-2 gap-3">
                  <div className="flex items-center gap-3 surface-glass rounded-md p-3">
                    <ShieldCheck className="h-4 w-4 text-neon flex-shrink-0" />
                    <span className="text-xs">100% authentic</span>
                  </div>
                  <div className="flex items-center gap-3 surface-glass rounded-md p-3">
                    <Truck className="h-4 w-4 text-neon flex-shrink-0" />
                    <span className="text-xs">Tracked shipping</span>
                  </div>
                </div>

                {!card.is_nfs && usingVintedFallback && (
                  <p className="mt-4 text-[11px] text-muted-foreground">
                    No direct listing link set yet — opens our full Vinted store: {VINTED_URL}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </section>

      {related.length > 0 && (
        <section className="px-4 md:px-6 pb-24 pt-12">
          <div className="mx-auto max-w-7xl">
            <SectionHeader title="You may also love" eyebrow="Related drops" />
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((c) => (
                <CardItem key={c.id} card={c} />
              ))}
            </div>
          </div>
        </section>
      )}
    </PageShell>
  );
}
