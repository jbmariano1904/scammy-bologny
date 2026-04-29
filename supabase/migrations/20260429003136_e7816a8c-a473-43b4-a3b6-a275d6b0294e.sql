REVOKE EXECUTE ON FUNCTION public.increment_card_recommendation_score() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.increment_card_recommendation_score() FROM anon;
REVOKE EXECUTE ON FUNCTION public.increment_card_recommendation_score() FROM authenticated;