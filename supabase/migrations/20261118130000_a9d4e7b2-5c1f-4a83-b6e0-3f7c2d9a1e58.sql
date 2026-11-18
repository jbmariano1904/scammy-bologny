-- Pedido 14, item 4: drops with a countdown.
-- A card with drop_at in the future is "locked": it must not reach a visitor's browser at all
-- (not its image, not its price, not its title) until the time comes.

-- 1. The two new fields. Both optional; NULL = an ordinary card, exactly as today.
ALTER TABLE public.cards
  ADD COLUMN IF NOT EXISTS drop_at timestamptz,
  ADD COLUMN IF NOT EXISTS drop_name text;

CREATE INDEX IF NOT EXISTS idx_cards_drop_at ON public.cards (drop_at) WHERE drop_at IS NOT NULL;

-- 2. The public read policy. Before: USING (true) — every row, for everyone.
--    After: visitors get a row only once its drop time has passed (or it has none);
--    admins keep reading everything through their own policy.
DROP POLICY IF EXISTS "Cards are viewable by everyone" ON public.cards;
DROP POLICY IF EXISTS "Cards are viewable once dropped" ON public.cards;
CREATE POLICY "Cards are viewable once dropped"
  ON public.cards FOR SELECT
  TO anon, authenticated
  USING (drop_at IS NULL OR drop_at <= now());

DROP POLICY IF EXISTS "Admins can view all cards" ON public.cards;
CREATE POLICY "Admins can view all cards"
  ON public.cards FOR SELECT
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

-- 3. hot_cards runs as its owner (security definer), so the policy above does not apply to it:
--    it has to leave locked cards out by itself.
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
    AND c.category <> 'mystery-packs'
    AND (c.drop_at IS NULL OR c.drop_at <= now())
  GROUP BY v.card_id
  HAVING count(*) >= 5
  ORDER BY views DESC, v.card_id
  LIMIT 50;
$$;

-- 4. What visitors may know about the next drop: when, what it is called, how many cards —
--    and the server's clock, so the countdown doesn't depend on the visitor's. Nothing else.
CREATE OR REPLACE FUNCTION public.upcoming_drop()
RETURNS TABLE (drop_at timestamptz, drop_name text, card_count bigint, server_now timestamptz)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH locked AS (
    SELECT c.drop_at, c.drop_name
    FROM public.cards c
    WHERE c.drop_at > now()
      AND c.status = 'available'
      AND NOT c.is_nfs
      AND c.category <> 'mystery-packs'
  ),
  next AS (SELECT min(l.drop_at) AS at FROM locked l)
  SELECT
    n.at,
    (SELECT l.drop_name FROM locked l
      WHERE l.drop_at = n.at AND coalesce(l.drop_name, '') <> ''
      ORDER BY l.drop_name LIMIT 1),
    (SELECT count(*) FROM locked l WHERE l.drop_at = n.at),
    now()
  FROM next n
  WHERE n.at IS NOT NULL;
$$;

REVOKE ALL ON FUNCTION public.upcoming_drop() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.upcoming_drop() TO anon, authenticated;
