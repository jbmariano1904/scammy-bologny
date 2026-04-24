import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type CardStat = {
  card_id: string;
  views: number;
  clicks: number;
};

export type CategoryStat = {
  category: string;
  views: number;
};

export type AnalyticsSummary = {
  total_views: number;
  total_clicks: number;
  views_7d: number;
  clicks_7d: number;
  per_card: CardStat[];
  per_category: CategoryStat[];
};

async function fetchAnalytics(): Promise<AnalyticsSummary> {
  const since7d = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

  // Pull raw rows — small site, simple aggregates client-side
  const [viewsRes, clicksRes, cardsRes] = await Promise.all([
    supabase.from("card_views").select("card_id, created_at").limit(10000),
    supabase.from("card_clicks").select("card_id, created_at").limit(10000),
    supabase.from("cards").select("id, category"),
  ]);

  if (viewsRes.error) throw viewsRes.error;
  if (clicksRes.error) throw clicksRes.error;
  if (cardsRes.error) throw cardsRes.error;

  const views = viewsRes.data ?? [];
  const clicks = clicksRes.data ?? [];
  const cards = cardsRes.data ?? [];
  const categoryByCard = new Map(cards.map((c) => [c.id, c.category]));

  const perCardMap = new Map<string, CardStat>();
  for (const v of views) {
    const cur = perCardMap.get(v.card_id) ?? { card_id: v.card_id, views: 0, clicks: 0 };
    cur.views += 1;
    perCardMap.set(v.card_id, cur);
  }
  for (const c of clicks) {
    const cur = perCardMap.get(c.card_id) ?? { card_id: c.card_id, views: 0, clicks: 0 };
    cur.clicks += 1;
    perCardMap.set(c.card_id, cur);
  }

  const perCategoryMap = new Map<string, number>();
  for (const v of views) {
    const cat = categoryByCard.get(v.card_id) ?? "unknown";
    perCategoryMap.set(cat, (perCategoryMap.get(cat) ?? 0) + 1);
  }

  return {
    total_views: views.length,
    total_clicks: clicks.length,
    views_7d: views.filter((v) => v.created_at >= since7d).length,
    clicks_7d: clicks.filter((c) => c.created_at >= since7d).length,
    per_card: Array.from(perCardMap.values()).sort((a, b) => b.views - a.views),
    per_category: Array.from(perCategoryMap.entries())
      .map(([category, views]) => ({ category, views }))
      .sort((a, b) => b.views - a.views),
  };
}

export const analyticsQueryOptions = () =>
  queryOptions({
    queryKey: ["admin", "analytics"],
    queryFn: fetchAnalytics,
    staleTime: 60_000,
  });
