-- Pedido 13, item 4: "Player form" — season numbers per player, typed in by hand in the admin.
-- No football data service is connected. One row per player: `player_key` is the name without
-- accents or capitals (the app computes it, same as slugifyName), so "Di María" and "di maria"
-- are the same player.
CREATE TABLE IF NOT EXISTS public.player_stats (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  player_key text NOT NULL UNIQUE CHECK (player_key <> '' AND player_key = lower(player_key)),
  player_name text NOT NULL,
  season text NOT NULL,
  games integer NOT NULL DEFAULT 0 CHECK (games >= 0),
  goals integer NOT NULL DEFAULT 0 CHECK (goals >= 0),
  assists integer NOT NULL DEFAULT 0 CHECK (assists >= 0),
  -- Ratings of the last matches, oldest first, 0 to 10 with one decimal. NULL = not filled in.
  last5 numeric(3,1)[] CHECK (
    last5 IS NULL OR (cardinality(last5) BETWEEN 1 AND 5 AND 0 <= ALL (last5) AND 10 >= ALL (last5))
  ),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.player_stats ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Player stats are public" ON public.player_stats;
CREATE POLICY "Player stats are public"
  ON public.player_stats FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Admins can insert player stats" ON public.player_stats;
CREATE POLICY "Admins can insert player stats"
  ON public.player_stats FOR INSERT
  TO authenticated
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

DROP POLICY IF EXISTS "Admins can update player stats" ON public.player_stats;
CREATE POLICY "Admins can update player stats"
  ON public.player_stats FOR UPDATE
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

DROP POLICY IF EXISTS "Admins can delete player stats" ON public.player_stats;
CREATE POLICY "Admins can delete player stats"
  ON public.player_stats FOR DELETE
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

-- "Updated <date>" on the card page must mean the numbers were touched, so every update stamps it.
DROP TRIGGER IF EXISTS update_player_stats_updated_at ON public.player_stats;
CREATE TRIGGER update_player_stats_updated_at
  BEFORE UPDATE ON public.player_stats
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
