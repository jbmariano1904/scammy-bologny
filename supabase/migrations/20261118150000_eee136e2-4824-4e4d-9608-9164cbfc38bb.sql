-- Pedido 15, item 2: "Make an offer" can be switched off per card. On by default, so every
-- card takes offers unless the admin says otherwise.
ALTER TABLE public.cards
  ADD COLUMN IF NOT EXISTS offers_enabled boolean NOT NULL DEFAULT true;
