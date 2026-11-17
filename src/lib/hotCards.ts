import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Card } from "@/lib/cards";

export type HotPeriod = "today" | "week";
export type HotCard = { card_id: string; views: number };

/** Below this the number isn't worth showing, and the database doesn't send it either. */
export const HOT_MIN_VIEWS = 5;
/** "Hot right now" needs this many cards at HOT_MIN_VIEWS or more, or it doesn't exist. */
export const HOT_MIN_CARDS = 3;

async function fetchHotCards(period: HotPeriod): Promise<HotCard[]> {
  const { data, error } = await supabase.rpc("hot_cards", { period });
  // Optional block: with the function missing (migration not applied) or unreachable, there is
  // simply nothing hot.
  if (error) return [];
  return (data ?? []).map((r) => ({ card_id: r.card_id, views: Number(r.views) }));
}

/** Cached for five minutes, so moving between pages doesn't call the function again. */
export const hotCardsQueryOptions = (period: HotPeriod) =>
  queryOptions({
    queryKey: ["hot_cards", period],
    queryFn: () => fetchHotCards(period),
    staleTime: 5 * 60_000,
  });

/** The hot list joined to the cards we can actually show, most viewed first. */
export function hotList(hot: HotCard[], cards: Card[]): { card: Card; views: number }[] {
  const byId = new Map(cards.map((c) => [c.id, c]));
  return hot
    .filter((h) => h.views >= HOT_MIN_VIEWS && byId.has(h.card_id))
    .sort((a, b) => b.views - a.views)
    .map((h) => ({ card: byId.get(h.card_id)!, views: h.views }));
}
