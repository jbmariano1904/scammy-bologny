ALTER TABLE public.cards ADD COLUMN IF NOT EXISTS in_vault boolean NOT NULL DEFAULT false;
ALTER TABLE public.cards ADD COLUMN IF NOT EXISTS vault_order integer;
CREATE INDEX IF NOT EXISTS cards_in_vault_idx ON public.cards (in_vault, vault_order) WHERE in_vault = true;
ALTER TABLE public.cards ADD COLUMN IF NOT EXISTS vault_emblem_url text;
ALTER TABLE public.cards ADD COLUMN IF NOT EXISTS is_nfs boolean NOT NULL DEFAULT false;