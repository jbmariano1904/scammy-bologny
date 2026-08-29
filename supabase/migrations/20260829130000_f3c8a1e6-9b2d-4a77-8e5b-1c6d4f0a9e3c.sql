ALTER TABLE public.cards ADD COLUMN vault_emblem_url text;
ALTER TABLE public.cards ADD COLUMN is_nfs boolean NOT NULL DEFAULT false;
