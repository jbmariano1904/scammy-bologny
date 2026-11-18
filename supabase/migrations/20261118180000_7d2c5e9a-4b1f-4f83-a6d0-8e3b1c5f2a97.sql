-- The offer minimum, checked by the database too: the browser's slider can be bypassed.
-- On every new 'offer' request: the card must exist, be for sale (available, not NFS, priced,
-- not locked in a drop, offers on), and the amount must be at least the shop's minimum share
-- of the card's price right now (site_settings 'shop'.offer_min_pct, 70 when unset).
CREATE OR REPLACE FUNCTION public.check_offer_request()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  c public.cards%ROWTYPE;
  min_pct numeric;
  amount numeric;
  floor_amount numeric;
BEGIN
  IF NEW.kind <> 'offer' THEN
    RETURN NEW;
  END IF;

  IF cardinality(NEW.card_ids) <> 1 THEN
    RAISE EXCEPTION 'An offer is for exactly one card.' USING ERRCODE = 'check_violation';
  END IF;

  SELECT * INTO c FROM public.cards WHERE id = NEW.card_ids[1];
  IF NOT FOUND
     OR c.status <> 'available'
     OR c.is_nfs
     OR NOT c.offers_enabled
     OR c.price IS NULL OR c.price <= 0
     OR (c.drop_at IS NOT NULL AND c.drop_at > now()) THEN
    RAISE EXCEPTION 'This card isn''t taking offers right now.' USING ERRCODE = 'check_violation';
  END IF;

  BEGIN
    amount := (NEW.data->>'amount')::numeric;
  EXCEPTION WHEN others THEN
    amount := NULL;
  END;
  IF amount IS NULL OR amount <= 0 THEN
    RAISE EXCEPTION 'The offer needs an amount.' USING ERRCODE = 'check_violation';
  END IF;

  SELECT CASE
           WHEN jsonb_typeof(value->'offer_min_pct') = 'number'
             THEN least(100, greatest(1, (value->>'offer_min_pct')::numeric))
         END
    INTO min_pct
    FROM public.site_settings WHERE key = 'shop';
  min_pct := coalesce(min_pct, 70);

  -- Same rounding as the slider (whole euros), so an offer right at the minimum gets through.
  floor_amount := round(c.price * min_pct / 100);
  IF amount < floor_amount THEN
    RAISE EXCEPTION 'Offers on this card start at €%.', floor_amount USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS check_offer_request ON public.requests;
CREATE TRIGGER check_offer_request
  BEFORE INSERT ON public.requests
  FOR EACH ROW EXECUTE FUNCTION public.check_offer_request();
