-- Cartas deitadas (landscape). Por omissão todas as cartas são de pé; o admin marca as
-- deitadas e o site troca a proporção da moldura (3:4 -> 4:3) e as dimensões da carta 3D.
-- Idempotente: pode correr mais do que uma vez sem erro.
ALTER TABLE public.cards
  ADD COLUMN IF NOT EXISTS orientation text NOT NULL DEFAULT 'portrait';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'cards_orientation_check' AND conrelid = 'public.cards'::regclass
  ) THEN
    ALTER TABLE public.cards
      ADD CONSTRAINT cards_orientation_check CHECK (orientation IN ('portrait', 'landscape'));
  END IF;
END $$;
