import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { BadgeCheck } from "lucide-react";
import { PageShell } from "@/components/PageShell";
import { ProtoWrap, CategoryHead } from "@/components/CategoryHeader";
import { ThumbImg } from "@/components/ThumbImg";
import { cardsQueryOptions, displayTitle, resolveImage } from "@/lib/cards";
import { certificateQueryOptions } from "@/lib/certificates";

export const Route = createFileRoute("/cert/$code")({
  loader: async ({ context: { queryClient }, params }) => {
    const [cert, cards] = await Promise.all([
      queryClient.ensureQueryData(certificateQueryOptions(params.code)),
      queryClient.ensureQueryData(cardsQueryOptions()),
    ]);
    if (!cert) throw notFound();
    const card = cards.find((c) => c.id === cert.card_id);
    if (!card) throw notFound();
    return { cert, card };
  },
  head: ({ loaderData }) => ({
    meta: [
      {
        title: loaderData
          ? `${loaderData.cert.cert_code} | Certificate | Scammy Collectors`
          : "Certificate | Scammy Collectors",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  notFoundComponent: () => (
    <PageShell>
      <ProtoWrap className="pb-24">
        <CategoryHead
          eyebrow="Certificate"
          title="Not one of ours"
          description="We couldn't find a certificate with that code. Check the code on the pass and try again."
        />
      </ProtoWrap>
    </PageShell>
  ),
  component: CertificatePage,
});

/**
 * The public side of a purchase: the card, its original photos, the sale date and "Sold by
 * Scammy Collectors". Never the buyer's name, email or price — the database function behind
 * this page doesn't return them.
 */
function CertificatePage() {
  const { code } = Route.useParams();
  const { data: cert } = useSuspenseQuery(certificateQueryOptions(code));
  const { data: cards } = useSuspenseQuery(cardsQueryOptions());
  const card = cards.find((c) => c.id === cert?.card_id);
  if (!cert || !card) throw notFound();

  const photos = Array.from(
    new Set(
      [
        card.scan_front_url,
        card.image_url,
        card.scan_back_url,
        ...(card.extra_images ?? []),
      ].filter((u): u is string => !!u && u.trim() !== ""),
    ),
  );
  const sold = new Date(cert.sold_on).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

  return (
    <PageShell>
      <ProtoWrap className="pb-24">
        <CategoryHead
          eyebrow={`Certificate ${cert.cert_code}`}
          title={displayTitle(card.title)}
          description={`Sold on ${sold}.`}
        />
        <div className="card-fiche cert-page">
          <p className="cert-seal display-font">
            <BadgeCheck className="h-5 w-5" /> Sold by Scammy Collectors
          </p>
          <dl className="specs">
            <div>
              <dt className="font-mono">Certificate</dt>
              <dd className="font-mono">{cert.cert_code}</dd>
            </div>
            <div>
              <dt className="font-mono">Sold on</dt>
              <dd className="font-mono">{sold}</dd>
            </div>
            {card.card_number && (
              <div>
                <dt className="font-mono">Card number</dt>
                <dd className="font-mono">{card.card_number}</dd>
              </div>
            )}
            {card.collection && (
              <div>
                <dt className="font-mono">Collection</dt>
                <dd>{card.collection}</dd>
              </div>
            )}
          </dl>
          <p className="micro font-mono cert-photos-label">Original photos</p>
          <div className="cert-photos">
            {photos.map((src, i) => (
              <a key={src} href={resolveImage(src)} target="_blank" rel="noopener noreferrer">
                <ThumbImg
                  src={src}
                  alt={`${displayTitle(card.title)}, photo ${i + 1}`}
                  loading="lazy"
                />
              </a>
            ))}
          </div>
          <p className="account-links">
            <Link to="/card/$slug" params={{ slug: card.slug }}>
              See the card&apos;s page
            </Link>
          </p>
        </div>
      </ProtoWrap>
    </PageShell>
  );
}
