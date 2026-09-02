import type { Card } from "@/lib/cards";
import { resolveVaultEmblem } from "./vaultEmblems";

export type VaultCard = {
  /** Presente só quando a peça vem mesmo do Supabase. */
  id?: string;
  title: string;
  player: string;
  team: string;
  category: string;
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
  /** Emblema de fundo já resolvido (carta → clube/coleção → monograma). */
  emblemUrl: string;
  /** Peça da coleção pessoal, não à venda — sem preço nem botão de compra. */
  isNfs: boolean;
};

/**
 * A única peça com direito às digitalizações locais exclusivas — identificada
 * pelo link do Vinted, que é único por anúncio (o Supabase tem várias cartas
 * do Prestianni, uma por paralelo; um "título contém Prestianni" apanhava-as
 * todas e dava-lhes a mesma textura errada).
 */
const PRESTIANNI_LOCAL_MEDIA = {
  vintedUrl:
    "https://www.vinted.pt/items/8214231218-gianluca-prestianni-rc-2425-topps-chrome-10-logofractor",
  frontImage: "/cards/prestianni-front.jpg",
  backImage: "/cards/prestianni-back.jpg",
};

/**
 * Verso genérico para peças reais sem `extra_images`: superfície escura com o
 * wordmark Scammy em néon. Nunca emprestar o verso de outra carta — antes disto
 * fica só sem verso "próprio", o que é preferível a mostrar dados errados.
 */
const GENERIC_BACK_DATA_URI =
  "data:image/svg+xml," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="532" height="780" viewBox="0 0 532 780">` +
      `<defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">` +
      `<stop offset="0" stop-color="#1a0507"/><stop offset="1" stop-color="#050102"/>` +
      `</linearGradient></defs>` +
      `<rect width="532" height="780" fill="url(#bg)"/>` +
      `<rect x="18" y="18" width="496" height="744" fill="none" stroke="rgba(255,90,50,0.35)" stroke-width="2"/>` +
      `<text x="266" y="368" text-anchor="middle" font-family="Arial, sans-serif" font-weight="900" font-size="52" letter-spacing="4" fill="#ff4433">SCAMMY</text>` +
      `<text x="266" y="416" text-anchor="middle" font-family="Arial, sans-serif" font-weight="700" font-size="16" letter-spacing="6" fill="rgba(255,255,255,0.5)">VERSO EM BREVE</text>` +
      `</svg>`,
  );

function isPrestianniCard(card: Card): boolean {
  return card.vinted_url?.trim() === PRESTIANNI_LOCAL_MEDIA.vintedUrl;
}

/**
 * `image_url`/`extra_images` do Supabase são a peça real anunciada — cada
 * peça do vault mostra sempre a SUA própria foto e os SEUS próprios dados,
 * nunca os de outra. Quando existir uma coluna de scan limpo (ex.:
 * `scan_front_url`/`scan_back_url`) no Supabase, o código já a lê primeiro e
 * só cai para `image_url`/`extra_images[0]` enquanto ela estiver vazia.
 */
type ScannableCard = Card & {
  scan_front_url?: string | null;
  scan_back_url?: string | null;
};

function toVaultCard(card: Card): VaultCard {
  const scannable = card as ScannableCard;
  const prestianni = isPrestianniCard(card);

  const frontImage = prestianni
    ? PRESTIANNI_LOCAL_MEDIA.frontImage
    : scannable.scan_front_url || card.image_url;

  const backImage = prestianni
    ? PRESTIANNI_LOCAL_MEDIA.backImage
    : scannable.scan_back_url || card.extra_images?.[0] || GENERIC_BACK_DATA_URI;

  const team = card.team || card.teams?.[0] || "";
  const collection = card.collection || "";

  return {
    id: card.id,
    title: card.title,
    player: card.player || card.players?.[0] || "",
    team,
    category: card.category,
    collection,
    parallel: card.card_type === "Other" ? card.card_type_other || "" : card.card_type || "",
    brand: card.collection?.split(" ").slice(-2)[0] || "",
    price: card.price,
    cardNumber: card.card_number || "",
    condition: card.condition || "",
    description: card.description,
    vintedUrl: card.vinted_url || "",
    frontImage,
    backImage,
    emblemUrl: resolveVaultEmblem({ vaultEmblemUrl: card.vault_emblem_url, team, collection }),
    isNfs: card.is_nfs,
  };
}

function compareVaultOrder(a: Card, b: Card): number {
  const av = a.vault_order ?? a.sort_order;
  const bv = b.vault_order ?? b.sort_order;
  if (av !== bv) return av - bv;
  return a.sort_order - b.sort_order;
}

/**
 * Curadoria manual: só as peças marcadas `in_vault` entram em palco, de
 * qualquer categoria, ordenadas por `vault_order` (com `sort_order` como
 * desempate e como fallback quando `vault_order` é nulo). O número de
 * capítulos é o número de peças escolhidas — sem padding, sem limite fixo.
 */
export function getVaultCards(availableCards: Card[]): VaultCard[] {
  return availableCards
    .filter((card) => card.in_vault)
    .sort(compareVaultOrder)
    .map(toVaultCard);
}
