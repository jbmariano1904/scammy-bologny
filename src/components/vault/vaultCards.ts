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

/**
 * `image_url`/`extra_images` do Supabase são a peça real anunciada — cada carta
 * do Benfica vault mostra sempre a SUA própria foto e os SEUS próprios dados,
 * nunca os de outra. A única exceção é a peça do Prestianni: essas duas texturas
 * locais (`/cards/prestianni-*.png`) são exclusivas dela e nunca servem de
 * fallback genérico para as restantes. Quando existir uma coluna de scan limpo
 * (ex.: `scan_front_url`/`scan_back_url`) no Supabase, o código já a lê primeiro
 * e só cai para `image_url`/`extra_images[0]` enquanto ela estiver vazia.
 */
type ScannableCard = Card & {
  scan_front_url?: string | null;
  scan_back_url?: string | null;
};

/**
 * O Supabase tem várias cartas do Prestianni (Chrome, Finest, Flagship, autos...),
 * uma por cada paralelo — um simples "título contém Prestianni" apanhava-as todas
 * e dava-lhes a mesma textura local errada. A peça com direito às digitalizações
 * locais é uma só: identificamo-la pelo link do Vinted, que é único por anúncio.
 */
function isPrestianniCard(card: Card): boolean {
  return card.vinted_url?.trim() === PRESTIANNI_FALLBACK.vintedUrl;
}

function toVaultCard(card: Card): VaultCard {
  const scannable = card as ScannableCard;
  const prestianni = isPrestianniCard(card);

  const frontImage = prestianni
    ? PRESTIANNI_FALLBACK.frontImage
    : scannable.scan_front_url || card.image_url;

  const backImage = prestianni
    ? PRESTIANNI_FALLBACK.backImage
    : scannable.scan_back_url || card.extra_images?.[0] || GENERIC_BACK_DATA_URI;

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
    frontImage,
    backImage,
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
