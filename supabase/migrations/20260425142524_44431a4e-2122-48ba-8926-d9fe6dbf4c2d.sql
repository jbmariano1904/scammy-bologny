-- Add rookie + autograph/hit flags, make rarity/condition optional
ALTER TABLE public.cards
  ADD COLUMN IF NOT EXISTS is_rookie boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_autograph_or_hit boolean NOT NULL DEFAULT false;

ALTER TABLE public.cards
  ALTER COLUMN rarity DROP NOT NULL,
  ALTER COLUMN condition DROP NOT NULL;

ALTER TABLE public.cards
  ALTER COLUMN rarity SET DEFAULT NULL,
  ALTER COLUMN condition SET DEFAULT NULL;