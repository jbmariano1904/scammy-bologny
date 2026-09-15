import { createFileRoute } from "@tanstack/react-router";
import { useMemo } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { PageShell } from "@/components/PageShell";
import { VaultExperience } from "@/components/vault/VaultExperience";
import { getVaultCards } from "@/components/vault/vaultCards";
import { cardsQueryOptions, vaultEligibleCards } from "@/lib/cards";

export const Route = createFileRoute("/vault")({
  loader: ({ context: { queryClient } }) => queryClient.ensureQueryData(cardsQueryOptions()),
  head: () => ({
    meta: [
      { title: "The Vault — Scammy Collectors" },
      {
        name: "description",
        content:
          "The Vault: uma montra 3D das peças escolhidas a dedo da coleção Scammy Collectors.",
      },
      { property: "og:title", content: "The Vault — Scammy Collectors" },
      {
        property: "og:description",
        content: "Entra no cofre: uma montra 3D das peças mais cobiçadas da coleção.",
      },
      { property: "og:type", content: "website" },
    ],
  }),
  component: VaultPage,
});

function VaultPage() {
  const { data } = useSuspenseQuery(cardsQueryOptions());
  // `getVaultCards` devolvia um array novo em cada render, e o efeito da cena depende de `cards`:
  // sem este memo, qualquer re-render do /vault deitava fora a cena 3D inteira e construía outra.
  const vaultCards = useMemo(() => getVaultCards(vaultEligibleCards(data)), [data]);

  return (
    <PageShell fullBleed hideStickyCta>
      <VaultExperience cards={vaultCards} />
    </PageShell>
  );
}
