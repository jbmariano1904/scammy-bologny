-- Pedido 13, item 3: "Why this price" — comparable sales typed in by hand in the admin.
-- Each entry: { "date": "YYYY-MM-DD", "label": text, "where": text, "price": number (EUR),
-- "url": text | null }. At most 8 per card. Empty by default: the block only shows with 2 or more.
ALTER TABLE public.cards
  ADD COLUMN IF NOT EXISTS price_comps jsonb NOT NULL DEFAULT '[]'::jsonb;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'cards_price_comps_check' AND conrelid = 'public.cards'::regclass
  ) THEN
    ALTER TABLE public.cards
      ADD CONSTRAINT cards_price_comps_check
      CHECK (jsonb_typeof(price_comps) = 'array' AND jsonb_array_length(price_comps) <= 8);
  END IF;
END $$;
