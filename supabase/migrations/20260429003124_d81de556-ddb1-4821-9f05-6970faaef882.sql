ALTER TABLE public.cards
  ADD COLUMN IF NOT EXISTS recommendation_score integer NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_cards_recommendation_score ON public.cards (recommendation_score DESC);

CREATE OR REPLACE FUNCTION public.increment_card_recommendation_score()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.cards
  SET recommendation_score = recommendation_score + 1
  WHERE id = NEW.card_id;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS increment_card_recommendation_score_on_view ON public.card_views;
CREATE TRIGGER increment_card_recommendation_score_on_view
AFTER INSERT ON public.card_views
FOR EACH ROW
EXECUTE FUNCTION public.increment_card_recommendation_score();