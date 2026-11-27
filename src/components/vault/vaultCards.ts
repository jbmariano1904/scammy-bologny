import type { Card } from "@/lib/cards";
import { displayTitle } from "@/lib/cards";
import type { CardFormat } from "@/lib/cardFormats";
import { resolveVaultEmblem } from "./vaultEmblems";
import { cardBrand } from "@/lib/cardBrand";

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
  /** Cofre de um colecionador (Pedido 16): o estado mostrado no lugar de "Personal collection". */
  ownedLabel?: string;
  /** Só no cofre do próprio dono: o vídeo da embalagem ("Packed on camera"). */
  packingVideoPath?: string | null;
  /**
   * Cofre de um colecionador (Pedido 19): de onde vem a peça. "shop" = comprada na loja, com
   * certificado e o selo "Scammy certified"; "collection" = da coleção dele, nunca verificada.
   */
  origin?: "shop" | "collection";
  /** Só nas compradas: o código do certificado (para a ligação ao /cert). */
  certCode?: string | null;
  /** Só no cofre do próprio dono, nas da coleção: "Pending review", "Rejected"… e a nota. */
  reviewLabel?: string | null;
  reviewNote?: string | null;
  /** Carta deitada — a cena usa a malha larga. */
  landscape?: boolean;
  /** Formato da peça (raw/slab): espessura e cantos da malha. */
  format: CardFormat;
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
      `<text x="266" y="416" text-anchor="middle" font-family="Arial, sans-serif" font-weight="700" font-size="16" letter-spacing="6" fill="rgba(255,255,255,0.5)">BACK COMING SOON</text>` +
      `</svg>`,
  );

/**
 * A malha 3D quer a face da carta de bordo a bordo, e é isso que as colunas `scan_*` guardam.
 * Sem digitalização usamos a fotografia do anúncio como recurso — a peça aparece à mesma, só com
 * o toploader e a secretária impressos na textura. É por isso que a listagem do admin assinala as
 * peças do vault a que ainda falta o scan (ver `vaultCardNeedsScan`, no fim deste ficheiro).
 *
 * Cada peça mostra sempre a SUA própria imagem e os SEUS próprios dados, nunca os de outra.
 */
function toVaultCard(card: Card): VaultCard {
  const frontImage = card.scan_front_url || card.image_url;
  const backImage = card.scan_back_url || card.extra_images?.[0] || GENERIC_BACK_DATA_URI;

  const team = card.team || card.teams?.[0] || "";
  const collection = card.collection || "";

  return {
    id: card.id,
    title: displayTitle(card.title),
    player: card.player || card.players?.[0] || "",
    team,
    category: card.category,
    collection,
    parallel: card.card_type === "Other" ? card.card_type_other || "" : card.card_type || "",
    brand: cardBrand(card.collection),
    price: card.price,
    cardNumber: card.card_number || "",
    condition: card.condition || "",
    description: card.description,
    vintedUrl: card.vinted_url || "",
    frontImage,
    backImage,
    emblemUrl: resolveVaultEmblem({ vaultEmblemUrl: card.vault_emblem_url, team, collection }),
    isNfs: card.is_nfs,
    landscape: card.orientation === "landscape",
    format: card.card_format,
  };
}

/**
 * O cofre de um colecionador: as cartas que comprou, na mesma cena do /vault. Nunca à venda
 * ali — sem preço nem botão de compra, pelo mesmo caminho das peças NFS.
 */
export function ownedVaultCards(
  cards: Card[],
  label: string,
  videos?: Map<string, string | null>,
  certs?: Map<string, string>,
): VaultCard[] {
  return cards.map((card) => ({
    ...toVaultCard(card),
    isNfs: true,
    ownedLabel: label,
    packingVideoPath: videos?.get(card.id) ?? null,
    origin: "shop" as const,
    certCode: certs?.get(card.id) ?? null,
  }));
}

/** A card from the collector's own collection, as the vault scene wants it. */
export type CollectionPiece = {
  id: string;
  name: string;
  cardNumber: string | null;
  collection: string | null;
  frontUrl: string | null;
  backUrl: string | null;
  reviewLabel?: string | null;
  reviewNote?: string | null;
};

/** Photo deleted (or not loaded): a plain dark face with the word, never someone else's card. */
const NO_PHOTO_DATA_URI =
  "data:image/svg+xml," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="532" height="745" viewBox="0 0 532 745">` +
      `<rect width="532" height="745" fill="#0b0607"/>` +
      `<rect x="18" y="18" width="496" height="709" fill="none" stroke="rgba(255,90,50,0.35)" stroke-width="2"/>` +
      `<text x="266" y="380" text-anchor="middle" font-family="Arial, sans-serif" font-weight="700" font-size="18" letter-spacing="5" fill="rgba(255,255,255,0.5)">NO PHOTO</text>` +
      `</svg>`,
  );

/**
 * Cards from the collector's own collection (Pedido 19): in the same scene, never for sale and
 * never certified — the details panel says "From my collection" and "Not verified".
 */
export function collectionVaultCards(pieces: CollectionPiece[], label: string): VaultCard[] {
  return pieces.map((p) => {
    const collection = p.collection ?? "";
    return {
      id: undefined,
      title: p.name,
      player: "",
      team: "",
      category: "",
      collection,
      parallel: "",
      brand: "",
      price: 0,
      cardNumber: p.cardNumber ?? "",
      condition: "",
      description: "",
      vintedUrl: "",
      frontImage: p.frontUrl || NO_PHOTO_DATA_URI,
      backImage: p.backUrl || GENERIC_BACK_DATA_URI,
      emblemUrl: resolveVaultEmblem({ vaultEmblemUrl: null, team: "", collection }),
      isNfs: true,
      ownedLabel: label,
      origin: "collection" as const,
      reviewLabel: p.reviewLabel ?? null,
      reviewNote: p.reviewNote ?? null,
      format: "raw" as CardFormat,
    };
  });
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

/**
 * Peça em palco no vault a que ainda falta a digitalização da frente — a que vai mostrar a
 * fotografia do anúncio em vez da face da carta. Usado pela listagem do admin para assinalar o
 * que falta digitalizar. Só conta para peças no vault: as outras nunca chegam à malha 3D.
 */
export function vaultCardNeedsScan(card: Pick<Card, "in_vault" | "scan_front_url">): boolean {
  return card.in_vault && !card.scan_front_url?.trim();
}
