-- Pedido 16, item 5: a collector's public vault (/v/<handle>). Only the cards in it — no
-- emails, no prices, no dates — and only when its owner made the vault public. A private
-- vault and a handle that doesn't exist both answer nothing.
CREATE OR REPLACE FUNCTION public.public_vault(p_handle text)
RETURNS TABLE (card_id uuid)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT DISTINCT pu.card_id
  FROM public.profiles pr
  JOIN public.purchases pu ON pu.user_id = pr.user_id
  WHERE lower(pr.handle) = lower(p_handle) AND pr.vault_public;
$$;

REVOKE ALL ON FUNCTION public.public_vault(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.public_vault(text) TO anon, authenticated;
