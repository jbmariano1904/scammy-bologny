-- Pedido 15, item 5: "Get alerts for" — who wants to hear about new cards of a player, a club or
-- a type. Nothing is emailed by the site yet: this is only the list. Visitors can only add
-- themselves (and remove themselves with their code); only admins read.
CREATE TABLE IF NOT EXISTS public.card_alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  kind text NOT NULL,
  value text NOT NULL,
  -- One code per sign-up, shared by the rows it created: the unsubscribe link removes them all.
  code uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT card_alerts_kind_check CHECK (kind IN ('player', 'team', 'type')),
  CONSTRAINT card_alerts_email_len CHECK (char_length(email) BETWEEN 3 AND 254),
  CONSTRAINT card_alerts_email_format CHECK (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  CONSTRAINT card_alerts_email_lower CHECK (email = lower(email)),
  CONSTRAINT card_alerts_value_len CHECK (char_length(btrim(value)) BETWEEN 1 AND 100),
  CONSTRAINT card_alerts_type_values CHECK (kind <> 'type' OR value IN ('autograph', 'numbered', 'graded')),
  CONSTRAINT card_alerts_unique UNIQUE (email, kind, value)
);

CREATE INDEX IF NOT EXISTS idx_card_alerts_code ON public.card_alerts (code);

ALTER TABLE public.card_alerts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can ask for alerts" ON public.card_alerts;
CREATE POLICY "Anyone can ask for alerts"
  ON public.card_alerts FOR INSERT
  TO anon, authenticated
  WITH CHECK (created_at BETWEEN now() - interval '1 minute' AND now() + interval '1 minute');

DROP POLICY IF EXISTS "Admins can read alerts" ON public.card_alerts;
CREATE POLICY "Admins can read alerts"
  ON public.card_alerts FOR SELECT
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

DROP POLICY IF EXISTS "Admins can delete alerts" ON public.card_alerts;
CREATE POLICY "Admins can delete alerts"
  ON public.card_alerts FOR DELETE
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

-- Sign-up without reading: inserts the rows and skips the ones already there (same email, kind
-- and value), so asking twice is harmless. Returns how many were new.
CREATE OR REPLACE FUNCTION public.subscribe_card_alerts(p_email text, p_items jsonb, p_code uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  added integer;
BEGIN
  IF jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) NOT BETWEEN 1 AND 10 THEN
    RAISE EXCEPTION 'Pick between 1 and 10 alerts';
  END IF;
  INSERT INTO public.card_alerts (email, kind, value, code)
  SELECT lower(btrim(p_email)), i->>'kind', btrim(i->>'value'), p_code
  FROM jsonb_array_elements(p_items) AS i
  ON CONFLICT (email, kind, value) DO NOTHING;
  GET DIAGNOSTICS added = ROW_COUNT;
  RETURN added;
END;
$$;

-- Unsubscribe with the code only: no email asked, none shown. Returns how many were removed.
CREATE OR REPLACE FUNCTION public.unsubscribe_card_alerts(p_code uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  removed integer;
BEGIN
  DELETE FROM public.card_alerts WHERE code = p_code;
  GET DIAGNOSTICS removed = ROW_COUNT;
  RETURN removed;
END;
$$;

REVOKE ALL ON FUNCTION public.subscribe_card_alerts(text, jsonb, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.subscribe_card_alerts(text, jsonb, uuid) TO anon, authenticated;
REVOKE ALL ON FUNCTION public.unsubscribe_card_alerts(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.unsubscribe_card_alerts(uuid) TO anon, authenticated;
