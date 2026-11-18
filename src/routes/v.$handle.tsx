import { createFileRoute, notFound } from "@tanstack/react-router";
import { useMemo } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { PageShell } from "@/components/PageShell";
import { ProtoWrap, CategoryHead } from "@/components/CategoryHeader";
import { CollectorCard } from "@/components/account/CollectorCard";
import { VaultExperience } from "@/components/vault/VaultExperience";
import { ownedVaultCards } from "@/components/vault/vaultCards";
import { cardsQueryOptions } from "@/lib/cards";
import { publicVaultQueryOptions } from "@/lib/vaults";
import { collectorLevel } from "@/lib/levels";
import { communityPhotoUrl } from "@/lib/appraisals";
import { useSiteSettings } from "@/lib/siteSettings";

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
  const vaultCards = useMemo(() => {
    if (!vault) return [];
    const ids = new Set(vault.cardIds);
    return ownedVaultCards(
      cards.filter((c) => ids.has(c.id)),
      `In @${vault.profile.handle}'s vault`,
    );
  }, [vault, cards]);
  if (!vault) throw notFound();

  return (
    <PageShell hideStickyCta>
      <ProtoWrap>
        <CategoryHead
          eyebrow="Collector"
          title={`@${vault.profile.handle}'s vault`}
          description={
            vaultCards.length
              ? `${vaultCards.length} card${vaultCards.length === 1 ? "" : "s"} from Scammy Collectors. Scroll in.`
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
            }}
          />
        </div>
      </ProtoWrap>
      {vaultCards.length > 0 && <VaultExperience cards={vaultCards} intro={false} />}
    </PageShell>
  );
}
