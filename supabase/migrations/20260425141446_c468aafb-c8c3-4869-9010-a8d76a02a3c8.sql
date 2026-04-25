ALTER TABLE public.cards
  ADD COLUMN IF NOT EXISTS extra_images TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS card_number TEXT,
  ADD COLUMN IF NOT EXISTS collection TEXT;

CREATE INDEX IF NOT EXISTS idx_cards_collection ON public.cards (collection);