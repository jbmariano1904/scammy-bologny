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

export const VINTED_URL = "https://www.vinted.pt/member/scammycollectors";

export type CardCategory = "benfica" | "football" | "tcg";

export type Card = {
  id: string;
  slug: string;
  title: string;
  player: string;
  team: string;
  category: CardCategory;
  subcategory: string;
  rarity: string;
  condition: string;
  price: number;
  image_url: string;
  vinted_url: string | null;
  description: string;
  featured: boolean;
  is_new: boolean;
  sort_order: number;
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
