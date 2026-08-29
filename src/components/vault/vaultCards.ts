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

/**
 * `card.image_url` (e `extra_images`) vêm das fotos do anúncio no Vinted: toploader
 * em suporte, fundo cinzento de estúdio. Fica bem numa página de produto, mas no
 * palco escuro do vault quebra a ambientação e distorce a proporção da carta em 3D
 * (a foto não enche o retângulo `CARD_WIDTH x CARD_HEIGHT` da mesma forma que uma
 * digitalização a direito). Enquanto o inventário não tiver digitalizações limpas,
 * usamos sempre as texturas fixas do Prestianni nas 6 peças — os metadados (título,
 * jogador, preço, numeração, condição, link do Vinted) continuam a vir do Supabase
 * normalmente. Quando existir uma coluna de scan (ex.: `scan_front_url`/
 * `scan_back_url`) no Supabase, basta preenchê-la: o código já lê esse campo aqui
 * primeiro e só cai no fallback do Prestianni quando estiver vazio.
 */
type ScannableCard = Card & {
  scan_front_url?: string | null;
  scan_back_url?: string | null;
};

function toVaultCard(card: Card): VaultCard {
  const scannable = card as ScannableCard;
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
    frontImage: scannable.scan_front_url || PRESTIANNI_FALLBACK.frontImage,
    backImage: scannable.scan_back_url || PRESTIANNI_FALLBACK.backImage,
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
