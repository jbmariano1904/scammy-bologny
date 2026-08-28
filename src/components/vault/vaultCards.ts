import type { Card } from "@/lib/cards";

export type VaultCard = {
  /** Presente só quando a peça vem mesmo do Supabase. */
  id?: string;
  title: string;
  player: string;
  team: string;
  collection: string;
  parallel: string;
  brand: string;
  price: number;
  cardNumber: string;
  condition: string;
  description: string;
  vintedUrl: string;
  frontImage: string;
  backImage: string;
};

const PRESTIANNI_FALLBACK: VaultCard = {
  title: "Gianluca Prestianni RC",
  player: "Prestianni",
  team: "SL Benfica",
  collection: "24/25 Topps Chrome",
  parallel: "Logofractor",
  brand: "Topps",
  price: 150,
  cardNumber: "02/10",
  condition: "Novo",
  description:
    "Rookie card do Gianluca Prestianni, paralelo Logofractor numerado a 10 exemplares. Serial 02/10. Pronta a enviar.",
  vintedUrl:
    "https://www.vinted.pt/items/8214231218-gianluca-prestianni-rc-2425-topps-chrome-10-logofractor",
  frontImage: "/cards/prestianni-front.png",
  backImage: "/cards/prestianni-back.png",
};

const VAULT_SIZE = 6;

function toVaultCard(card: Card): VaultCard {
  return {
    id: card.id,
    title: card.title,
    player: card.player || card.players?.[0] || "",
    team: card.team || card.teams?.[0] || "",
    collection: card.collection || "",
    parallel: card.card_type === "Other" ? card.card_type_other || "" : card.card_type || "",
    brand: card.collection?.split(" ").slice(-2)[0] || "",
    price: card.price,
    cardNumber: card.card_number || "",
    condition: card.condition || "",
    description: card.description,
    vintedUrl: card.vinted_url || "",
    frontImage: card.image_url,
    backImage: card.extra_images?.[0] || card.image_url,
  };
}

/**
 * Enquanto o inventário real da Benfica Vault tiver menos de 6 peças, completa
 * a fila com cópias do Prestianni (dados reais do anúncio) para que a cena
 * tenha sempre 6 grupos. Assim que houver 6+ cartas reais, usa-as diretamente.
 */
export function getVaultCards(benficaCards: Card[]): VaultCard[] {
  const real = benficaCards.map(toVaultCard);
  if (real.length >= VAULT_SIZE) return real.slice(0, VAULT_SIZE);

  const result = [...real];
  while (result.length < VAULT_SIZE) {
    result.push({ ...PRESTIANNI_FALLBACK });
  }
  return result;
}
