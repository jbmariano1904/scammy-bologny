ALTER TABLE public.cards
  ADD COLUMN IF NOT EXISTS tags text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS patch_type text,
  ADD COLUMN IF NOT EXISTS is_graded boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS grading_company text,
  ADD COLUMN IF NOT EXISTS grade_value text,
  ADD COLUMN IF NOT EXISTS certification_number text,
  ADD COLUMN IF NOT EXISTS is_hand_signed boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_numbered boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS players text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS teams text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS competitions text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS card_type text,
  ADD COLUMN IF NOT EXISTS card_type_other text;

CREATE INDEX IF NOT EXISTS idx_cards_tags ON public.cards USING gin (tags);
CREATE INDEX IF NOT EXISTS idx_cards_players ON public.cards USING gin (players);
CREATE INDEX IF NOT EXISTS idx_cards_teams ON public.cards USING gin (teams);
CREATE INDEX IF NOT EXISTS idx_cards_competitions ON public.cards USING gin (competitions);
CREATE INDEX IF NOT EXISTS idx_cards_condition ON public.cards (condition);
CREATE INDEX IF NOT EXISTS idx_cards_card_type ON public.cards (card_type);
CREATE INDEX IF NOT EXISTS idx_cards_patch_type ON public.cards (patch_type);