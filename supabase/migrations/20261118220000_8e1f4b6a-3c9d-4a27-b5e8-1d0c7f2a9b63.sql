-- Pedido 16, item 4: the public certificate page (/cert/<code>). Anyone holding the code sees
-- which card it is and when it was sold — never who bought it, their email or the price.
CREATE OR REPLACE FUNCTION public.public_certificate(p_code text)
RETURNS TABLE (cert_code text, card_id uuid, sold_on date)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.cert_code, p.card_id, p.purchased_at::date
  FROM public.purchases p
  WHERE p.cert_code = upper(btrim(p_code));
$$;

REVOKE ALL ON FUNCTION public.public_certificate(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.public_certificate(text) TO anon, authenticated;
