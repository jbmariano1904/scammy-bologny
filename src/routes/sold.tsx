import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { PageShell } from "@/components/PageShell";
import { EmptyState } from "@/components/EmptyState";
import { ProtoWrap, CategoryHead } from "@/components/CategoryHeader";
import { ThumbImg } from "@/components/ThumbImg";
import { cardsQueryOptions, displayTitle, soldArchive, soldWhen } from "@/lib/cards";
import { siteSettingsQueryOptions, useSiteSettings } from "@/lib/siteSettings";
import { SITE_URL } from "@/lib/site";

const DESCRIPTION = "Cards that already found a collector. Gone, but on the record.";

export const Route = createFileRoute("/sold")({
  loader: ({ context: { queryClient } }) =>
    Promise.all([
      queryClient.ensureQueryData(cardsQueryOptions()),
      queryClient.ensureQueryData(siteSettingsQueryOptions()),
    ]),
  head: () => ({
    meta: [
      { title: "Sold Archive | Scammy Collectors" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "Sold Archive | Scammy Collectors" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:url", content: `${SITE_URL}/sold` },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}/sold` }],
  }),
  component: SoldPage,
});

/**
 * The sold archive: every card marked sold, newest first. A record, not a shop — each tile opens
 * the card's page, which for a sold card has no buy or contact button. The sale price only shows
 * if the owner turned it on in the admin (Site content → Sold archive).
 */
function SoldPage() {
  const { data: allCards } = useSuspenseQuery(cardsQueryOptions());
  const showPrices = useSiteSettings().shop.show_sold_prices;
  const sold = soldArchive(allCards);
  const now = Date.now();

  return (
    <PageShell>
      <section className="relative">
        <ProtoWrap>
          <CategoryHead
            eyebrow="The archive"
            title="Sold"
            description="Gone, but on the record. Every card here already found its collector."
          />
        </ProtoWrap>
      </section>

      <section className="pb-24">
        <ProtoWrap>
          {sold.length > 0 ? (
            <ul className="sold-grid">
              {sold.map((card) => (
                <li key={card.id}>
                  <Link to="/card/$slug" params={{ slug: card.slug }} className="sold-tile">
                    <div className="im">
                      <ThumbImg src={card.image_url} alt="" loading="lazy" />
                      <span className="stamp display-font">Sold</span>
                      <span className="when font-mono" suppressHydrationWarning>
                        {soldWhen(card.sold_at!, now)}
                      </span>
                    </div>
                    <p className="t">{displayTitle(card.title)}</p>
                    {showPrices && <p className="p font-mono">Sold for €{card.price}</p>}
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState>Nothing sold yet. Give it a minute.</EmptyState>
          )}
        </ProtoWrap>
      </section>
    </PageShell>
  );
}
