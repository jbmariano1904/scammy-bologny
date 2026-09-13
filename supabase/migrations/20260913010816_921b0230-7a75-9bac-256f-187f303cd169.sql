-- Manually-entered pull odds for boxes & cases. Nullable: no value means "not published yet",
-- never a placeholder — the storefront must not imply odds that haven't been confirmed.
ALTER TABLE public.cards ADD COLUMN IF NOT EXISTS odds_auto numeric;
ALTER TABLE public.cards ADD COLUMN IF NOT EXISTS odds_numbered numeric;
ALTER TABLE public.cards ADD COLUMN IF NOT EXISTS odds_hits numeric;
