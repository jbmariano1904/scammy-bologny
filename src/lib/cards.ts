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

export type CardCategory = string;

export type CardStatus = "available" | "sold" | "hidden";
export type CardSort = "recommended" | "price-asc" | "price-desc" | "alpha";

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

/** Cards visible to public (excludes sold + hidden) */
export const availableCards = (cards: Card[]) => cards.filter((c) => c.status === "available");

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
    "tags" | "is_rookie" | "is_autograph_or_hit" | "is_hand_signed" | "is_numbered" | "is_graded"
  >,
  tag: string,
) {
  return (
    (card.tags ?? []).includes(tag) ||
    (tag === "Rookie" && card.is_rookie) ||
    (tag === "Autograph" && card.is_autograph_or_hit) ||
    (tag === "Hand Signed" && card.is_hand_signed) ||
    (tag === "Numbered" && card.is_numbered) ||
    (tag === "Graded" && card.is_graded)
  );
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
