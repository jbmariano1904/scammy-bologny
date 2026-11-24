import { createFileRoute, notFound } from "@tanstack/react-router";
import { useMemo } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { PageShell } from "@/components/PageShell";
import { ProtoWrap, CategoryHead } from "@/components/CategoryHeader";
import { CollectorCard } from "@/components/account/CollectorCard";
import { VaultExperience } from "@/components/vault/VaultExperience";
import { collectionVaultCards, ownedVaultCards } from "@/components/vault/vaultCards";
import { publicCollectionQueryOptions, publicPhotoUrl } from "@/lib/collection";
import { useQuery } from "@tanstack/react-query";
import { cardsQueryOptions } from "@/lib/cards";
import { publicVaultQueryOptions } from "@/lib/vaults";
import { collectorLevel } from "@/lib/levels";
import { communityPhotoUrl } from "@/lib/appraisals";
import { useSiteSettings } from "@/lib/siteSettings";
import { publicBadgesQueryOptions } from "@/lib/badges";

export const Route = createFileRoute("/v/$handle")({
  loader: async ({ context: { queryClient }, params }) => {
    const [vault] = await Promise.all([
      queryClient.ensureQueryData(publicVaultQueryOptions(params.handle)),
      queryClient.ensureQueryData(cardsQueryOptions()),
    ]);
    // A private vault and an unknown handle look exactly the same from outside.
    if (!vault) throw notFound();
    return { handle: vault.profile.handle };
  },
  head: ({ loaderData }) => ({
    meta: [
      {
        title: loaderData
          ? `@${loaderData.handle}'s Vault | Scammy Collectors`
          : "Vault | Scammy Collectors",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  notFoundComponent: () => (
    <PageShell>
      <ProtoWrap className="pb-24">
        <CategoryHead
          eyebrow="Vault"
          title="Not found"
          description="There's no public vault here."
        />
      </ProtoWrap>
    </PageShell>
  ),
  component: PublicVaultPage,
});

/** A collector's public vault: their collector card, then their cards in the 3D vault. */
function PublicVaultPage() {
  const { handle } = Route.useParams();
  const { data: vault } = useSuspenseQuery(publicVaultQueryOptions(handle));
  const { data: cards } = useSuspenseQuery(cardsQueryOptions());
  const { levels } = useSiteSettings();
  // Only the approved cards from their own collection — the database returns nothing else.
  const { data: collection = [] } = useQuery(publicCollectionQueryOptions(handle));
  // Pedido 25: badges only when their owner switched them on; none → no row at all.
  const { data: badges = [] } = useQuery(publicBadgesQueryOptions(handle));
  const shopCards = useMemo(() => {
    if (!vault) return [];
    const ids = new Set(vault.cardIds);
    return ownedVaultCards(
      cards.filter((c) => ids.has(c.id)),
      `In @${vault.profile.handle}'s vault`,
      undefined,
      vault.certs,
    );
  }, [vault, cards]);
  const vaultCards = useMemo(
    () => [
      ...shopCards,
      ...collectionVaultCards(
        collection.map((c) => ({
          id: c.id,
          name: c.name,
          cardNumber: c.card_number,
          collection: c.collection,
          frontUrl: publicPhotoUrl(c.public_front),
          backUrl: c.public_back ? publicPhotoUrl(c.public_back) : null,
        })),
        vault ? `In @${vault.profile.handle}'s vault` : "In the vault",
      ),
    ],
    [shopCards, collection, vault],
  );
  if (!vault) throw notFound();

  return (
    <PageShell hideStickyCta>
      <ProtoWrap>
        <CategoryHead
          eyebrow="Collector"
          title={`@${vault.profile.handle}'s vault`}
          description={
            vaultCards.length
              ? [
                  shopCards.length &&
                    `${shopCards.length} card${shopCards.length === 1 ? "" : "s"} from Scammy Collectors`,
                  collection.length && `${collection.length} from their own collection`,
                ]
                  .filter(Boolean)
                  .join(", ") + ". Scroll in."
              : "No cards on the shelf yet."
          }
        />
        <div className="card-fiche public-vault-card">
          <CollectorCard
            face={{
              ...vault.profile,
              logoUrl: vault.profile.center_logo
                ? communityPhotoUrl(vault.profile.center_logo)
                : null,
              level: collectorLevel(levels, vault.cardIds.length, vault.profile.level_override)
                .level.name,
              badges: badges.length ? badges : undefined,
            }}
          />
        </div>
      </ProtoWrap>
      {vaultCards.length > 0 && <VaultExperience cards={vaultCards} intro={false} personal />}
    </PageShell>
  );
}
