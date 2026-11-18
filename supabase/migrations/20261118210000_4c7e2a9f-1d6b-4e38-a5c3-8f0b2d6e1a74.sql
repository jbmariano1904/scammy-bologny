-- Pedido 16, item 3: purchases. A purchase exists only when the admin fills in a buyer's email
-- (Vinted sales keep working as before). Each buyer reads only their own; admins read and
-- write all. The price paid and the email never leave the admin and the buyer.
CREATE SEQUENCE IF NOT EXISTS public.cert_number_seq START 1;

CREATE TABLE IF NOT EXISTS public.purchases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- RESTRICT: a card with a certificate can't vanish from under it.
  card_id uuid NOT NULL REFERENCES public.cards (id) ON DELETE RESTRICT,
  buyer_email text NOT NULL,
  -- Empty until the buyer has an account with that email, confirmed. Deleting the account
  -- unlinks the purchase; the shop keeps the record.
  user_id uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  purchased_at timestamptz NOT NULL DEFAULT now(),
  cert_code text NOT NULL UNIQUE
    DEFAULT ('SC-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.cert_number_seq')::text, 4, '0')),
  packing_video_path text,
  price_paid numeric(10, 2),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT purchases_email_format CHECK (buyer_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' AND char_length(buyer_email) <= 254),
  CONSTRAINT purchases_email_lower CHECK (buyer_email = lower(buyer_email)),
  CONSTRAINT purchases_price_check CHECK (price_paid IS NULL OR price_paid >= 0),
  CONSTRAINT purchases_cert_format CHECK (cert_code ~ '^SC-[0-9]{4}-[0-9]{4,}$')
);
ALTER SEQUENCE public.cert_number_seq OWNED BY public.purchases.cert_code;

CREATE INDEX IF NOT EXISTS idx_purchases_user ON public.purchases (user_id);
CREATE INDEX IF NOT EXISTS idx_purchases_card ON public.purchases (card_id);
CREATE INDEX IF NOT EXISTS idx_purchases_email ON public.purchases (buyer_email) WHERE user_id IS NULL;

ALTER TABLE public.purchases ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Buyers read their own purchases" ON public.purchases;
CREATE POLICY "Buyers read their own purchases"
  ON public.purchases FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Admins read purchases" ON public.purchases;
CREATE POLICY "Admins read purchases"
  ON public.purchases FOR SELECT
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

DROP POLICY IF EXISTS "Admins add purchases" ON public.purchases;
CREATE POLICY "Admins add purchases"
  ON public.purchases FOR INSERT
  TO authenticated
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

DROP POLICY IF EXISTS "Admins change purchases" ON public.purchases;
CREATE POLICY "Admins change purchases"
  ON public.purchases FOR UPDATE
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

DROP POLICY IF EXISTS "Admins delete purchases" ON public.purchases;
CREATE POLICY "Admins delete purchases"
  ON public.purchases FOR DELETE
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

REVOKE ALL ON public.purchases FROM anon;

-- A new purchase for an email that already has a confirmed account goes straight to it.
CREATE OR REPLACE FUNCTION public.purchase_link_on_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  NEW.buyer_email := lower(btrim(NEW.buyer_email));
  IF NEW.user_id IS NULL THEN
    SELECT u.id INTO NEW.user_id
    FROM auth.users u
    WHERE lower(u.email) = NEW.buyer_email AND u.email_confirmed_at IS NOT NULL
    LIMIT 1;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS purchase_link_on_insert ON public.purchases;
CREATE TRIGGER purchase_link_on_insert
  BEFORE INSERT ON public.purchases
  FOR EACH ROW EXECUTE FUNCTION public.purchase_link_on_insert();

-- When someone confirms their email (or signs up already confirmed), the purchases made with
-- that email become theirs. Never before the email is confirmed.
CREATE OR REPLACE FUNCTION public.purchase_link_on_confirm()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.email_confirmed_at IS NOT NULL
     AND (TG_OP = 'INSERT' OR OLD.email_confirmed_at IS NULL OR OLD.email IS DISTINCT FROM NEW.email) THEN
    UPDATE public.purchases
       SET user_id = NEW.id
     WHERE user_id IS NULL AND buyer_email = lower(NEW.email);
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_confirmed_link_purchases ON auth.users;
CREATE TRIGGER on_auth_user_confirmed_link_purchases
  AFTER INSERT OR UPDATE OF email_confirmed_at, email ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.purchase_link_on_confirm();
