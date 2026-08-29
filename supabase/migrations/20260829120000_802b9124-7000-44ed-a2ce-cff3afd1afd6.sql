ALTER TABLE public.cards ADD COLUMN in_vault boolean NOT NULL DEFAULT false;
ALTER TABLE public.cards ADD COLUMN vault_order integer;
CREATE INDEX cards_in_vault_idx ON public.cards (in_vault, vault_order) WHERE in_vault = true;
