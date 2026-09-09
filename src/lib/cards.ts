import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

import benfica1 from "@/assets/card-benfica-1.jpg";
import benfica2 from "@/assets/card-benfica-2.jpg";
import benfica3 from "@/assets/card-benfica-3.jpg";
import football1 from "@/assets/card-football-1.jpg";
import football2 from "@/assets/card-football-2.jpg";
import tcg1 from "@/assets/card-tcg-1.jpg";
import tcg2 from "@/assets/card-tcg-2.jpg";
import tcgLorcana from "@/assets/card-tcg-lorcana.jpg";

export const VINTED_URL = "https://www.vinted.pt/member/281605045";

/**
 * Hoje as compras fecham no Vinted; quando o checkout próprio existir,
 * mudar só isto para "internal" — nenhum componente que usa getShopEntry()
 * precisa de redesenho.
 */
export const CHECKOUT_MODE: "vinted" | "internal" = "vinted";

export function getShopEntry(): { href: string; label: string; external: boolean } {
  if (CHECKOUT_MODE === "internal") {
    return { href: "/shop", label: "Shop the Vault", external: false };
  }
  return { href: VINTED_URL, label: "Browse on Vinted", external: true };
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

export function resolveImage(url: string): string {
  return seedImageMap[url] ?? url;
}

export function cardLink(card: Pick<Card, "vinted_url">): string {
  return card.vinted_url && card.vinted_url.trim() !== "" ? card.vinted_url : VINTED_URL;
}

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
  return (data ?? []) as Card[];
}

export const cardsQueryOptions = () =>
  queryOptions({
    queryKey: ["cards"],
    queryFn: fetchAllCards,
  });

/** Cards visible to public listings (excludes sold, hidden, and NFS personal-collection pieces) */
export const availableCards = (cards: Card[]) =>
  cards.filter((c) => c.status === "available" && !c.is_nfs);

/**
 * Cards eligible for the vault stage: same status filter as `availableCards`,
 * but includes NFS pieces — the vault is a showcase, not a shop, so
 * personal-collection items that aren't for sale still belong on stage.
 */
export const vaultEligibleCards = (cards: Card[]) => cards.filter((c) => c.status === "available");

/** Recently sold cards, newest first */
export const recentlySold = (cards: Card[], limit = 12) =>
  cards
    .filter((c) => c.status === "sold" && c.sold_at)
    .sort((a, b) => (b.sold_at ?? "").localeCompare(a.sold_at ?? ""))
    .slice(0, limit);

export function cardPlayers(card: Pick<Card, "player" | "players">): string[] {
  return card.players?.length ? card.players : card.player ? [card.player] : [];
}

export function cardTeams(card: Pick<Card, "team" | "teams">): string[] {
  return card.teams?.length ? card.teams : card.team ? [card.team] : [];
}

export function cardParallel(card: Pick<Card, "card_type" | "card_type_other">): string | null {
  return card.card_type === "Other" ? card.card_type_other || "Other" : card.card_type;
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
