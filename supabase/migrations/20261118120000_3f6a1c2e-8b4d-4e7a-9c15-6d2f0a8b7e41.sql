-- Pedido 14, item 1: "Hot right now".
-- Visitors still cannot read card_views (referrers stay admin-only). This function gives them
-- one thing only: the card id and how many views it had in the period, for cards that are for
-- sale in a public category, and only from 5 views up — smaller numbers never leave the database.
-- period: 'today' = last 24 hours, 'week' = last 7 days. Anything else returns nothing.
CREATE OR REPLACE FUNCTION public.hot_cards(period text)
RETURNS TABLE (card_id uuid, views bigint)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT v.card_id, count(*) AS views
  FROM public.card_views v
  JOIN public.cards c ON c.id = v.card_id
  WHERE v.created_at >= now() - CASE period
          WHEN 'today' THEN interval '24 hours'
          WHEN 'week' THEN interval '7 days'
        END
    AND c.status = 'available'
    AND NOT c.is_nfs
    -- Same rule as isPublicCategory() in src/lib/site.ts (SHOW_MYSTERY_PACKS = false).
    AND c.category <> 'mystery-packs'
  GROUP BY v.card_id
  HAVING count(*) >= 5
  ORDER BY views DESC, v.card_id
  LIMIT 50;
$$;

REVOKE ALL ON FUNCTION public.hot_cards(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.hot_cards(text) TO anon, authenticated;
