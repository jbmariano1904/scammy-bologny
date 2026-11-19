import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { CardFormat } from "@/lib/cardFormats";
import { isPublicCategory } from "@/lib/site";

import benfica1 from "@/assets/card-benfica-1.jpg";
import benfica2 from "@/assets/card-benfica-2.jpg";
import benfica3 from "@/assets/card-benfica-3.jpg";
import football1 from "@/assets/card-football-1.jpg";
import football2 from "@/assets/card-football-2.jpg";
import tcg1 from "@/assets/card-tcg-1.jpg";
import tcg2 from "@/assets/card-tcg-2.jpg";
import tcgLorcana from "@/assets/card-tcg-lorcana.jpg";

/**
 * Hoje as compras fecham no Vinted; quando o checkout próprio existir,
 * mudar só isto para "internal" — nenhum componente que usa getShopEntry()
 * precisa de redesenho.
 */
export const CHECKOUT_MODE: "vinted" | "internal" = "vinted";

export function getShopEntry(storeUrl: string): {
  href: string;
  label: string;
  external: boolean;
} {
  if (CHECKOUT_MODE === "internal") {
    return { href: "/shop", label: "Shop the Vault", external: false };
  }
  return { href: storeUrl, label: "Browse on Vinted", external: true };
}

export type CardCategory = string;

export type CardStatus = "available" | "sold" | "hidden";
export type CardSort = "recommended" | "price-asc" | "price-desc" | "alpha";

export type CardMarkerTone =
  | "neon"
  | "cyan"
  | "amber"
  | "fuchsia"
  | "lime"
  | "rose"
  | "violet"
  | "blue"
  | "emerald"
  | "orange"
  | "slate";

export type CardMarker = { key: string; label: string; tone: CardMarkerTone };

export type Card = {
  id: string;
  slug: string;
  title: string;
  player: string;
  team: string;
  category: CardCategory;
  subcategory: string;
  rarity: string | null;
  condition: string | null;
  tags: string[];
  patch_type: string | null;
  is_graded: boolean;
  grading_company: string | null;
  grade_value: string | null;
  certification_number: string | null;
  is_hand_signed: boolean;
  is_numbered: boolean;
  players: string[];
  teams: string[];
  competitions: string[];
  card_type: string | null;
  card_type_other: string | null;
  is_rookie: boolean;
  is_autograph_or_hit: boolean;
  is_case_hit: boolean;
  /** Manually-entered pull odds (%) for boxes & cases. Null = not published yet, never a placeholder. */
  odds_auto: number | null;
  odds_numbered: number | null;
  odds_hits: number | null;
  /** Boxes only (Pedido 21): images for the opening animation. Null = the dark box as before. */
  box_lid_image: string | null;
  box_front_image: string | null;
  box_pack_image: string | null;
  /** Pedido 23: a 1032x812 PNG of the card for the Google Wallet pass. Null = not made yet. */
  wallet_image_url: string | null;
  /** Pedido 24: the card's 3D model (.glb, real size) for "View on your desk". Null = none yet. */
  model_url: string | null;
  /** Mystery packs only: the minimum market value of the pieces in a pack. Null = not set, and
   * the guarantee block simply doesn't render — never a placeholder number. */
  guaranteed_value: number | null;
  /** Digitalização de bordo a bordo, para a malha 3D do vault. Null = cai para `image_url`. */
  scan_front_url: string | null;
  scan_back_url: string | null;
  price: number;
  image_url: string;
  extra_images: string[];
  card_number: string | null;
  collection: string | null;
  vinted_url: string | null;
  description: string;
  featured: boolean;
  is_new: boolean;
  sort_order: number;
  recommendation_score: number;
  status: CardStatus;
  sold_at: string | null;
  available_quantity: number | null;
  in_vault: boolean;
  vault_order: number | null;
  vault_emblem_url: string | null;
  is_nfs: boolean;
  dive_enabled: boolean;
  focal_points: FocalPoint[];
  /** 'landscape' = carta deitada: frame 4:3 instead of 3:4, wider 3D mesh in the vault. */
  orientation: "portrait" | "landscape";
  /** 'slab' = graded slab photo: slab depth/corners in the vault, art region for the accent color. */
  card_format: CardFormat;
  /** TCG card-page ambient background color. 'auto' extracts from the image, 'manual' is
   * admin-picked (accent_color), 'brand' always uses the Scammy red regardless of accent_color. */
  accent_mode: "auto" | "manual" | "brand";
  accent_color: string | null;
  accent_intensity: number;
  /** "Make an offer" is offered on this card (on by default). */
  offers_enabled: boolean;
  /** Drop: until this moment the card is locked and the database keeps it from visitors. */
  drop_at: string | null;
  drop_name: string | null;
  /** Comparable sales behind the price, typed in by hand in the admin. Never filled automatically. */
  price_comps: PriceComp[];
};

/** One comparable sale. `date` is YYYY-MM-DD, `price` is in euros, `where` is free text ("eBay"). */
export type PriceComp = {
  date: string;
  label: string;
  where: string;
  price: number;
  url: string | null;
};

export const MAX_PRICE_COMPS = 8;

/** Our price against the average of the comparable sales. */
export function priceCompStats(price: number, comps: Pick<PriceComp, "price">[]) {
  const average = comps.reduce((sum, c) => sum + c.price, 0) / comps.length;
  return { average, diffPct: Math.round(((price - average) / average) * 100) };
}

/**
 * The comparable sales fit to show or store: a real date, a description and a price above zero.
 * A link survives only if it is http(s) — it ends up in an href. Anything else is dropped.
 */
export function cleanPriceComps(raw: unknown): PriceComp[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((r: Partial<Record<keyof PriceComp, unknown>> | null) => {
      const url = squish(String(r?.url ?? ""));
      return {
        date: String(r?.date ?? ""),
        label: squish(String(r?.label ?? "")),
        where: squish(String(r?.where ?? "")),
        price: Number(r?.price),
        url: /^https?:\/\//i.test(url) ? url : null,
      };
    })
    .filter(
      (c) =>
        /^\d{4}-\d{2}-\d{2}$/.test(c.date) &&
        !Number.isNaN(Date.parse(c.date)) &&
        c.label !== "" &&
        Number.isFinite(c.price) &&
        c.price > 0,
    )
    .slice(0, MAX_PRICE_COMPS);
}

export type FocalPointKind = "rookie" | "serial" | "auto" | "patch" | "finish";

/** x/y are percentages (0-100) of the card image; z is the zoom scale at that stop. */
export type FocalPoint = {
  k: string;
  x: number;
  y: number;
  z: number;
  title: string;
  text: string;
};

// Map seeded local asset paths back to imported URLs so existing cards still display.
const seedImageMap: Record<string, string> = {
  "/src/assets/card-benfica-1.jpg": benfica1,
  "/src/assets/card-benfica-2.jpg": benfica2,
  "/src/assets/card-benfica-3.jpg": benfica3,
  "/src/assets/card-football-1.jpg": football1,
  "/src/assets/card-football-2.jpg": football2,
  "/src/assets/card-tcg-1.jpg": tcg1,
  "/src/assets/card-tcg-2.jpg": tcg2,
  "/src/assets/card-tcg-lorcana.jpg": tcgLorcana,
};

/**
 * Card titles are stored as "Player - Set - Parallel"; on screen the separator is " | ".
 * Only a hyphen with whitespace on both sides changes, so "Saint-Germain", "24-25",
 * "Jean-Pierre" and "Mini-Box" stay as they are. Display only — never write this back.
 */
export function displayTitle(title: string): string {
  return squish(title.replace(/\s+-\s+/g, " | "));
}

/** Junta espaços repetidos e corta os das pontas. Só na apresentação: a base de dados fica igual. */
export function squish(text: string | null | undefined): string {
  return (text ?? "").replace(/\s+/g, " ").trim();
}

const META_DESCRIPTION_MAX = 155;
const META_DESCRIPTION_SIGNOFF = "Verified by hand, shipped with care from Portugal.";

/**
 * Descrição para o <head> da carta. Se a carta tiver descrição, é essa. Se não, monta-se uma a
 * partir só do que a carta tem (título, paralelo, grading, autógrafo, RC, numeração) — nunca se
 * inventa um dado — mais a assinatura da casa, até ~155 caracteres.
 */
export function cardMetaDescription(
  card: Pick<
    Card,
    | "description"
    | "title"
    | "card_type"
    | "card_type_other"
    | "is_graded"
    | "grading_company"
    | "grade_value"
    | "is_hand_signed"
    | "is_rookie"
    | "is_numbered"
    | "card_number"
  >,
): string {
  const own = squish(card.description);
  if (own) return own;

  const title = squish(card.title.replace(/\s+-\s+/g, " "));
  const parallel = squish(card.card_type === "Other" ? card.card_type_other : card.card_type);
  const name =
    parallel && !title.toLowerCase().includes(parallel.toLowerCase())
      ? `${title} ${parallel}`
      : title;

  const facts: string[] = [];
  const company = squish(card.grading_company);
  const grade = squish(card.grade_value);
  if (card.is_graded && grade)
    facts.push(company && company !== "Other" ? `${company} ${grade}` : `graded ${grade}`);
  else if (card.is_graded && company && company !== "Other") facts.push(`graded by ${company}`);
  if (card.is_hand_signed) facts.push("hand-signed");
  if (card.is_rookie) facts.push("rookie card");
  const number = squish(card.card_number);
  if (card.is_numbered && number.includes("/")) facts.push(`numbered ${number}`);
  const factLine = facts.length ? `${facts.join(", ")}.` : "";

  const parts = [`${name}.`, factLine.charAt(0).toUpperCase() + factLine.slice(1)].filter(Boolean);
  const full = [...parts, META_DESCRIPTION_SIGNOFF].join(" ");
  if (full.length <= META_DESCRIPTION_MAX) return full;
  const short = parts.join(" ");
  if (short.length <= META_DESCRIPTION_MAX) return short;
  return `${short.slice(0, META_DESCRIPTION_MAX - 1).replace(/\s+\S*$/, "")}…`;
}

export function resolveImage(url: string): string {
  return seedImageMap[url] ?? url;
}

// Any photo in the bucket can have one: uploads made since thumbnails exist get it on upload,
// older JPG/PNG get it from the admin's "Generate thumbnails" (Site content). Always WebP.
const THUMBABLE_RE =
  /(\/storage\/v1\/object\/public\/card-images\/.+?)(?<!\.w800)\.(?:webp|jpe?g|png)$/i;

/**
 * The 800px listing thumbnail uploaded next to the original (`<name>.w800.webp`), or the image
 * itself when it has none. Render it through `ThumbImg`, which falls back to the original if the
 * thumbnail turns out to be missing.
 */
export function cardThumb(url: string): string {
  return resolveImage(url).replace(THUMBABLE_RE, "$1.w800.webp");
}

/** The card's own Vinted listing, or the shop profile (admin → Site content) when it has none. */
export function cardLink(card: Pick<Card, "vinted_url">, storeUrl: string): string {
  return card.vinted_url && card.vinted_url.trim() !== "" ? card.vinted_url : storeUrl;
}

/** Can this piece be bought? Not if it lives in the personal collection, and not once it sold. */
export const isBuyable = (card: Pick<Card, "is_nfs" | "status">) =>
  !card.is_nfs && card.status !== "sold";

/** Offers are taken on cards that can be bought, have a price, aren't locked and allow them. */
export const canOffer = (
  card: Pick<Card, "is_nfs" | "status" | "price" | "offers_enabled" | "drop_at">,
) =>
  card.offers_enabled !== false &&
  isBuyable(card) &&
  card.price > 0 &&
  !(card.drop_at && Date.parse(card.drop_at) > Date.now());

export function cardQuantity(card: Pick<Card, "available_quantity">): number {
  const q = card.available_quantity;
  return q && q > 0 ? q : 1;
}

async function fetchAllCards(): Promise<Card[]> {
  const { data, error } = await supabase
    .from("cards")
    .select("*")
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: false });
  if (error) throw error;
  // dive_enabled/focal_points default here too, not just in the DB: until the Phase 3
  // migration is applied, the columns don't exist yet and would otherwise come back
  // undefined instead of false/[].
  return (data ?? []).map((row) => {
    const partial = row as unknown as Partial<Card>;
    return {
      ...row,
      dive_enabled: partial.dive_enabled ?? false,
      focal_points: partial.focal_points ?? [],
      accent_mode: partial.accent_mode ?? "auto",
      accent_color: partial.accent_color ?? null,
      accent_intensity: partial.accent_intensity ?? 100,
      odds_auto: partial.odds_auto ?? null,
      odds_numbered: partial.odds_numbered ?? null,
      odds_hits: partial.odds_hits ?? null,
      box_lid_image: partial.box_lid_image ?? null,
      box_front_image: partial.box_front_image ?? null,
      box_pack_image: partial.box_pack_image ?? null,
      wallet_image_url: partial.wallet_image_url ?? null,
      model_url: partial.model_url ?? null,
      guaranteed_value: partial.guaranteed_value ?? null,
      scan_front_url: partial.scan_front_url ?? null,
      scan_back_url: partial.scan_back_url ?? null,
      orientation: partial.orientation ?? "portrait",
      card_format: partial.card_format ?? "raw",
      price_comps: cleanPriceComps(partial.price_comps),
      offers_enabled: partial.offers_enabled ?? true,
      drop_at: partial.drop_at ?? null,
      drop_name: partial.drop_name ?? null,
    };
  }) as Card[];
}

export const cardsQueryOptions = () =>
  queryOptions({
    queryKey: ["cards"],
    queryFn: fetchAllCards,
  });

/** Cards visible to public listings (excludes sold, hidden, NFS pieces and hidden categories) */
export const availableCards = (cards: Card[]) =>
  cards.filter((c) => c.status === "available" && !c.is_nfs && isPublicCategory(c.category));

/**
 * Cards eligible for the vault stage: same status filter as `availableCards`,
 * but includes NFS pieces — the vault is a showcase, not a shop, so
 * personal-collection items that aren't for sale still belong on stage.
 */
export const vaultEligibleCards = (cards: Card[]) =>
  cards.filter((c) => c.status === "available" && isPublicCategory(c.category));

/** Recently sold cards, newest first */
export const recentlySold = (cards: Card[], limit = 12) =>
  cards
    .filter((c) => c.status === "sold" && c.sold_at)
    .sort((a, b) => (b.sold_at ?? "").localeCompare(a.sold_at ?? ""))
    .slice(0, limit);

/** The sold archive (/sold): every sold card with a sale date in a public category, newest first. */
export const soldArchive = (cards: Card[]) =>
  recentlySold(cards, Infinity).filter((c) => isPublicCategory(c.category));

/** When a card sold, the way the archive says it: "2 days ago", "Last week", then month and year. */
export function soldWhen(soldAt: string, now: number): string {
  const days = Math.floor((now - Date.parse(soldAt)) / 86_400_000);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  if (days < 14) return "Last week";
  return new Date(soldAt).toLocaleDateString("en-GB", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function cardPlayers(card: Pick<Card, "player" | "players">): string[] {
  return card.players?.length ? card.players : card.player ? [card.player] : [];
}

export function cardTeams(card: Pick<Card, "team" | "teams">): string[] {
  return card.teams?.length ? card.teams : card.team ? [card.team] : [];
}

export function cardParallel(card: Pick<Card, "card_type" | "card_type_other">): string | null {
  return card.card_type === "Other" ? card.card_type_other || "Other" : card.card_type;
}

/** Counts of each non-empty `collection` value across a set of cards, e.g. for edition filters. */
export function editionCounts(
  cards: Pick<Card, "collection">[],
): { name: string; count: number }[] {
  const map = new Map<string, number>();
  for (const c of cards) {
    const collection = c.collection?.trim();
    if (collection) map.set(collection, (map.get(collection) ?? 0) + 1);
  }
  return Array.from(map.entries()).map(([name, count]) => ({ name, count }));
}

const DIACRITICS_RE = new RegExp("[\\u0300-\\u036f]", "g");

export function slugifyName(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(DIACRITICS_RE, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

// Trimmed and space-collapsed: several `player` values in the table carry a trailing space, and
// without this they never match the same name inside the title.
export const normalise = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(DIACRITICS_RE, "").replace(/\s+/g, " ").trim();

/**
 * The part of the title that tells this piece apart from the others — "Black Lazer Auto" out of
 * "Gianluca Prestianni - 24/25 Topps Chrome - Black Lazer Auto". For the player panel, where the
 * name is already on the row above and the edition on the line below.
 *
 * Works by segment, not by substring: a segment goes only if nothing but the player's name and
 * the edition was in it. If everything goes, the parallel stands in; if there isn't one either,
 * nothing does — the title carried no distinguishing information, and putting the name and the
 * edition back would just repeat the two lines around it.
 */
export function cardShortTitle(card: Card): string | null {
  const noise = [...cardPlayers(card), card.collection ?? ""].map(normalise).filter(Boolean);
  const kept = card.title
    .split(/\s+[-–—·|]\s+/)
    .filter((part) => {
      const rest = noise.reduce((s, n) => s.split(n).join(" "), normalise(part));
      return /[a-z0-9]/.test(rest);
    })
    .join(" · ");
  return kept || cardParallel(card);
}

export function hasCardTag(
  card: Pick<
    Card,
    | "tags"
    | "is_rookie"
    | "is_autograph_or_hit"
    | "is_hand_signed"
    | "is_numbered"
    | "is_graded"
    | "patch_type"
  >,
  tag: string,
) {
  return (
    (card.tags ?? []).includes(tag) ||
    (tag === "Rookie" && card.is_rookie) ||
    ((tag === "Autograph" || tag === "Auto on card") && card.is_autograph_or_hit) ||
    (tag === "Hand Signed" && card.is_hand_signed) ||
    (tag === "Numbered" && card.is_numbered) ||
    (tag === "Graded" && card.is_graded) ||
    (tag === "Match Worn" && isMatchWornPatch(card))
  );
}

function numberedDenominator(cardNumber: string | null): number | null {
  const match = cardNumber?.match(/\/\s*(\d{1,4})\b/);
  if (!match) return null;
  const denominator = Number(match[1]);
  return Number.isFinite(denominator) ? denominator : null;
}

export function isMatchWornPatch(card: Pick<Card, "patch_type">): boolean {
  return card.patch_type?.trim().toLowerCase() === "match worn";
}

export function isPatchAutoCard(
  card: Pick<
    Card,
    "subcategory" | "tags" | "patch_type" | "is_autograph_or_hit" | "is_hand_signed"
  >,
): boolean {
  const subcategory = card.subcategory.toLowerCase().replace(/\s+/g, " ");
  return (
    subcategory === "patch / auto" ||
    subcategory === "patch/auto" ||
    subcategory === "rare / autos" ||
    subcategory === "rare/autos" ||
    (card.tags ?? []).includes("Patch") ||
    isMatchWornPatch(card) ||
    card.is_autograph_or_hit ||
    card.is_hand_signed
  );
}

export function cardMarkers(
  card: Pick<
    Card,
    | "card_number"
    | "is_numbered"
    | "patch_type"
    | "is_graded"
    | "grading_company"
    | "grade_value"
    | "is_hand_signed"
    | "is_autograph_or_hit"
    | "tags"
    | "category"
  >,
): CardMarker[] {
  const markers: CardMarker[] = [];
  const tags = card.tags ?? [];

  // Boxes & Cases: only box-specific markers are relevant
  if (card.category === "boxes-cases") {
    if (tags.includes("Auto Guaranteed")) {
      markers.push({ key: "auto-guaranteed", label: "✦ Auto Guaranteed", tone: "emerald" });
    }
    if (tags.includes("Patch or Auto Guaranteed")) {
      markers.push({
        key: "patch-or-auto-guaranteed",
        label: "✦ Patch or Auto Guaranteed",
        tone: "fuchsia",
      });
    }
    if (tags.includes("Numbered Guaranteed")) {
      markers.push({ key: "numbered-guaranteed", label: "# Numbered Guaranteed", tone: "amber" });
    }
    return markers;
  }

  // Mystery Packs: only pack-specific markers
  if (card.category === "mystery-packs") {
    if (tags.includes("1 Numbered"))
      markers.push({ key: "pack-1-numbered", label: "1 Numbered", tone: "rose" });
    if (tags.includes("2 Numbered"))
      markers.push({ key: "pack-2-numbered", label: "2 Numbered", tone: "amber" });
    if (tags.includes("1 Auto or 1 Patch"))
      markers.push({ key: "pack-auto-or-patch", label: "1 Auto or 1 Patch", tone: "fuchsia" });
    return markers;
  }

  const denominator = numberedDenominator(card.card_number);
  const lowNumberTones: CardMarkerTone[] = [
    "rose",
    "amber",
    "lime",
    "cyan",
    "violet",
    "blue",
    "emerald",
    "orange",
    "fuchsia",
    "neon",
  ];

  if (card.is_numbered || denominator) {
    markers.push({
      key: "numbered",
      label: denominator && denominator <= 10 ? `/${denominator}` : "Numbered",
      tone: denominator && denominator <= 10 ? lowNumberTones[denominator - 1] : "slate",
    });
  }
  if (isMatchWornPatch(card))
    markers.push({ key: "match-worn", label: "Match Worn", tone: "cyan" });
  if (card.is_graded) {
    markers.push({
      key: "graded",
      label: [card.grading_company, card.grade_value].filter(Boolean).join(" ") || "Graded",
      tone: "amber",
    });
  }
  if (card.is_hand_signed)
    markers.push({ key: "hand-signed", label: "✍ Hand Signed", tone: "fuchsia" });
  if (card.is_autograph_or_hit) {
    const isOnCard = tags.includes("Auto on card");
    if (isOnCard) {
      markers.push({ key: "on-card-auto", label: "✦ On-Card Auto", tone: "lime" });
    } else {
      markers.push({ key: "sticker-auto", label: "★ Sticker Auto", tone: "orange" });
    }
  }
  if (tags.includes("Jersey Number"))
    markers.push({ key: "jersey-number", label: "👕 Jersey #", tone: "blue" });
  if (tags.includes("Colour Match"))
    markers.push({ key: "colour-match", label: "🎨 Colour Match", tone: "violet" });

  return markers;
}

/**
 * Unified badge system: every pill on a card (grid or detail page) is one
 * accent color — red — at one of three intensities. Color used to carry
 * meaning (cyan/amber/fuchsia/...); now only text and intensity do.
 */
export type CardBadgeTier = "solid" | "hit" | "common";
export type CardBadge = { key: string; label: string; tier: CardBadgeTier };

// Markers that signal a genuine "hit" — worth the brighter border + glow.
// Everything else (Rookie, Patch, New, jersey #, colour match...) is common.
const HIT_MARKER_KEYS = new Set([
  "numbered",
  "numbered-guaranteed",
  "pack-1-numbered",
  "pack-2-numbered",
  "graded",
  "hand-signed",
  "on-card-auto",
  "sticker-auto",
  "auto-guaranteed",
  "patch-or-auto-guaranteed",
  "pack-auto-or-patch",
]);

// Lower number = shown first, and kept when a grid card caps at 3 badges.
const BADGE_PRIORITY: Record<string, number> = {
  "case-hit": 1,
  featured: 2,
  numbered: 3,
  "numbered-guaranteed": 3,
  "pack-1-numbered": 3,
  "pack-2-numbered": 3,
  graded: 4,
  "hand-signed": 5,
  "on-card-auto": 5,
  "sticker-auto": 5,
  "auto-guaranteed": 5,
  "patch-or-auto-guaranteed": 5,
  "pack-auto-or-patch": 5,
  "tag-Rookie": 6,
  "match-worn": 7,
  "tag-Patch": 8,
  new: 9,
  "tag-Special Parallel": 10,
  "tag-Insert": 10,
  "jersey-number": 11,
  "colour-match": 11,
};

const EXTRA_TAG_BADGES = ["Rookie", "Patch", "Special Parallel", "Insert"] as const;

/** Full, priority-ordered badge list for a card. Grid cards slice to 3; the detail page shows all. */
export function cardBadges(card: Card): CardBadge[] {
  const badges: CardBadge[] = [];

  if (card.is_case_hit) badges.push({ key: "case-hit", label: "Case Hit", tier: "hit" });
  if (card.featured) badges.push({ key: "featured", label: "Featured", tier: "solid" });

  for (const m of cardMarkers(card)) {
    badges.push({
      key: m.key,
      label: m.label,
      tier: HIT_MARKER_KEYS.has(m.key) ? "hit" : "common",
    });
  }

  for (const tag of EXTRA_TAG_BADGES) {
    if (hasCardTag(card, tag)) {
      badges.push({ key: `tag-${tag}`, label: tag === "Rookie" ? "RC" : tag, tier: "common" });
    }
  }

  if (card.is_new) badges.push({ key: "new", label: "New", tier: "common" });

  return badges.sort((a, b) => (BADGE_PRIORITY[a.key] ?? 99) - (BADGE_PRIORITY[b.key] ?? 99));
}

export const badgeToneClasses: Record<CardBadgeTier, string> = {
  solid:
    "border-transparent bg-[oklch(0.58_0.24_25)] text-white shadow-[0_0_12px_oklch(0.58_0.24_25/0.5)]",
  hit: "border-[oklch(0.58_0.24_25/0.55)] bg-black/60 text-white shadow-[0_0_10px_oklch(0.58_0.24_25/0.3)]",
  common: "border-[oklch(0.58_0.24_25/0.28)] bg-black/60 text-white",
};

export function sortCards(cards: Card[], sort: CardSort): Card[] {
  return [...cards].sort((a, b) => {
    if (sort === "price-asc") return a.price - b.price;
    if (sort === "price-desc") return b.price - a.price;
    if (sort === "alpha") return a.title.localeCompare(b.title);
    return (
      (b.recommendation_score ?? 0) - (a.recommendation_score ?? 0) || a.sort_order - b.sort_order
    );
  });
}
