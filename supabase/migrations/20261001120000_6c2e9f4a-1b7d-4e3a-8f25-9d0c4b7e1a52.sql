-- Formato da peça: carta solta ('raw') ou numa slab ('slab'). Independente do grading: uma slab
-- pode ser PSA, BGS, SGC ou CGC, e há peças graduadas fotografadas fora da slab.
-- As medidas de cada formato vivem em src/lib/cardFormats.ts; um formato novo acrescenta-se lá
-- e aqui, na restrição.
-- Idempotente: pode correr mais do que uma vez sem erro.
ALTER TABLE public.cards
  ADD COLUMN IF NOT EXISTS card_format text NOT NULL DEFAULT 'raw';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'cards_card_format_check' AND conrelid = 'public.cards'::regclass
  ) THEN
    ALTER TABLE public.cards
      ADD CONSTRAINT cards_card_format_check CHECK (card_format IN ('raw', 'slab'));
  END IF;
END $$;
