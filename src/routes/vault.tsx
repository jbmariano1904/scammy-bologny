import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { PageShell } from "@/components/PageShell";
import { VaultExperience } from "@/components/vault/VaultExperience";
import { getVaultCards } from "@/components/vault/vaultCards";
import { availableCards, cardsQueryOptions } from "@/lib/cards";

export const Route = createFileRoute("/vault")({
  loader: async ({ context: { queryClient } }) => {
    await queryClient.ensureQueryData(cardsQueryOptions());
  },
  head: () => ({
    meta: [
      { title: "Benfica Vault — Scammy Collectors" },
      {
        name: "description",
        content:
          "A Benfica Vault: uma montra 3D das peças mais cobiçadas da coleção Scammy Collectors.",
      },
      { property: "og:title", content: "Benfica Vault — Scammy Collectors" },
      {
        property: "og:description",
        content: "Entra no cofre: uma montra 3D das peças mais cobiçadas da coleção Benfica.",
      },
      { property: "og:type", content: "website" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Archivo:wght@400;500;600;700&family=Chakra+Petch:wght@400;500;600&display=swap",
      },
    ],
  }),
  component: VaultPage,
});

function VaultPage() {
  const { data } = useSuspenseQuery(cardsQueryOptions());
  const benficaCards = availableCards(data).filter((card) => card.category === "benfica");
  const vaultCards = getVaultCards(benficaCards);

  return (
    <PageShell fullBleed hideStickyCta>
      <VaultExperience cards={vaultCards} />
    </PageShell>
  );
}
