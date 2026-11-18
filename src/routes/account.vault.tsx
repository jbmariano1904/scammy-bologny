import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { PageShell } from "@/components/PageShell";
import { ProtoWrap, CategoryHead } from "@/components/CategoryHeader";
import { VaultExperience } from "@/components/vault/VaultExperience";
import { collectionVaultCards, ownedVaultCards } from "@/components/vault/vaultCards";
import { useAccount } from "@/lib/account";
import { cardsQueryOptions } from "@/lib/cards";
import { myPurchasesQueryOptions } from "@/lib/purchases";
import { STATUS_LABEL, myCollectionQueryOptions } from "@/lib/collection";
import { CollectionManager } from "@/components/account/CollectionManager";

export const Route = createFileRoute("/account/vault")({
  head: () => ({
    meta: [{ title: "My Vault | Scammy Collectors" }, { name: "robots", content: "noindex" }],
  }),
  component: MyVaultPage,
});

/** The collector's own vault: the cards they bought from us, in the /vault scene. */
function MyVaultPage() {
  const navigate = useNavigate();
  const { user, loading, profile } = useAccount();
  const { data: purchases, isLoading } = useQuery(myPurchasesQueryOptions(user?.id));
  const { data: cards } = useQuery(cardsQueryOptions());
  const { data: collection = [] } = useQuery(myCollectionQueryOptions(user?.id));

  useEffect(() => {
    if (!loading && !user) navigate({ to: "/account/sign-in" });
  }, [loading, user, navigate]);

  const vaultCards = useMemo(() => {
    if (!purchases || !cards) return null;
    const ids = new Set(purchases.map((p) => p.card_id));
    const owned = cards.filter((c) => ids.has(c.id));
    const videos = new Map(purchases.map((p) => [p.card_id, p.packing_video_path]));
    const certs = new Map(purchases.map((p) => [p.card_id, p.cert_code]));
    const label = profile ? `In @${profile.handle}'s vault` : "In your vault";
    return [
      ...ownedVaultCards(owned, label, videos, certs),
      ...collectionVaultCards(
        collection.map((c) => ({
          id: c.id,
          name: c.name,
          cardNumber: c.card_number,
          collection: c.collection,
          frontUrl: c.frontUrl,
          backUrl: c.backUrl,
          // Only the owner sees how the review stands.
          reviewLabel: c.status === "private" ? null : STATUS_LABEL[c.status],
          reviewNote: c.status === "rejected" ? c.review_note : null,
        })),
        label,
      ),
    ];
  }, [purchases, cards, profile, collection]);

  if (loading || !user || isLoading || !vaultCards) {
    return (
      <PageShell>
        <div className="py-32 text-center">
          <Loader2 className="mx-auto h-6 w-6 animate-spin text-neon" />
        </div>
      </PageShell>
    );
  }

  if (vaultCards.length === 0) {
    return (
      <PageShell>
        <ProtoWrap className="pb-24">
          <CategoryHead
            eyebrow="My vault"
            title="Empty shelf, for now"
            description="Cards you buy from us take their place here, in 3D — and so can the ones from your own collection."
          />
          <div className="card-fiche">
            <div className="acts">
              <Link to="/" className="act">
                Browse the shop
              </Link>
              <Link to="/account" className="act">
                Back to my account
              </Link>
            </div>
          </div>
          <CollectionManager
            userId={user.id}
            cards={collection}
            vaultPublic={Boolean(profile?.vault_public)}
          />
        </ProtoWrap>
      </PageShell>
    );
  }

  return (
    <PageShell fullBleed hideStickyCta>
      <VaultExperience cards={vaultCards} intro={false} />
      <ProtoWrap className="pb-24">
        <CollectionManager
          userId={user.id}
          cards={collection}
          vaultPublic={Boolean(profile?.vault_public)}
        />
      </ProtoWrap>
    </PageShell>
  );
}
