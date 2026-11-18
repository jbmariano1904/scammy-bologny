-- Pedido 17, item 3: the break room. Everything sits behind site_settings 'shop'.breaks_enabled,
-- off by default: while it's off the public functions return nothing at all. A reservation is not
-- a payment — it files a request (kind 'break') and puts the spots on hold ('requested') until
-- the admin confirms them ('taken') or frees them.

ALTER TABLE public.requests DROP CONSTRAINT IF EXISTS requests_kind_check;
ALTER TABLE public.requests
  ADD CONSTRAINT requests_kind_check CHECK (kind IN ('offer', 'bundle', 'find', 'sell', 'break'));

CREATE TABLE IF NOT EXISTS public.breaks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  product text,
  description text,
  status text NOT NULL DEFAULT 'draft',
  live_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT breaks_title_len CHECK (char_length(btrim(title)) BETWEEN 1 AND 120),
  CONSTRAINT breaks_product_len CHECK (product IS NULL OR char_length(product) <= 200),
  CONSTRAINT breaks_description_len CHECK (description IS NULL OR char_length(description) <= 2000),
  CONSTRAINT breaks_status_check CHECK (status IN ('draft', 'open', 'full', 'done')),
  CONSTRAINT breaks_live_url CHECK (live_url IS NULL OR live_url ~ '^https://[^\s]+$')
);

CREATE TABLE IF NOT EXISTS public.break_spots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  break_id uuid NOT NULL REFERENCES public.breaks (id) ON DELETE CASCADE,
  name text NOT NULL,
  price numeric NOT NULL,
  status text NOT NULL DEFAULT 'available',
  sort integer NOT NULL DEFAULT 0,
  request_id uuid REFERENCES public.requests (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT break_spots_name_len CHECK (char_length(btrim(name)) BETWEEN 1 AND 60),
  CONSTRAINT break_spots_price CHECK (price >= 0),
  CONSTRAINT break_spots_status_check CHECK (status IN ('available', 'requested', 'taken')),
  CONSTRAINT break_spots_unique_name UNIQUE (break_id, name)
);

CREATE INDEX IF NOT EXISTS idx_break_spots_break ON public.break_spots (break_id, sort);

ALTER TABLE public.breaks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.break_spots ENABLE ROW LEVEL SECURITY;

-- Only the admin touches the tables; visitors go through the functions below.
DROP POLICY IF EXISTS "Admins manage breaks" ON public.breaks;
CREATE POLICY "Admins manage breaks" ON public.breaks FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
DROP POLICY IF EXISTS "Admins manage break spots" ON public.break_spots;
CREATE POLICY "Admins manage break spots" ON public.break_spots FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE OR REPLACE FUNCTION public.breaks_enabled()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT coalesce((SELECT (value->>'breaks_enabled')::boolean FROM public.site_settings WHERE key = 'shop'), false);
$$;

-- When every spot is taken the break is full; free one and it opens again.
CREATE OR REPLACE FUNCTION public.break_spots_sync_status()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  b uuid := coalesce(NEW.break_id, OLD.break_id);
  all_taken boolean;
BEGIN
  SELECT count(*) > 0 AND bool_and(status = 'taken') INTO all_taken
  FROM public.break_spots WHERE break_id = b;
  IF all_taken THEN
    UPDATE public.breaks SET status = 'full' WHERE id = b AND status = 'open';
  ELSE
    UPDATE public.breaks SET status = 'open' WHERE id = b AND status = 'full';
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS break_spots_sync_status ON public.break_spots;
CREATE TRIGGER break_spots_sync_status
  AFTER INSERT OR UPDATE OF status OR DELETE ON public.break_spots
  FOR EACH ROW EXECUTE FUNCTION public.break_spots_sync_status();

-- The break on show: the latest open or full one, only while breaks are switched on. The live
-- link only once it's full.
CREATE OR REPLACE FUNCTION public.public_break()
RETURNS TABLE (id uuid, title text, product text, description text, status text, live_url text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT b.id, b.title, b.product, b.description, b.status,
         CASE WHEN b.status = 'full' THEN b.live_url END
  FROM public.breaks b
  WHERE public.breaks_enabled() AND b.status IN ('open', 'full')
  ORDER BY b.created_at DESC
  LIMIT 1;
$$;

-- Its spots: name, price and state. Never who asked for them.
CREATE OR REPLACE FUNCTION public.public_break_spots(p_break uuid)
RETURNS TABLE (id uuid, name text, price numeric, status text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT s.id, s.name, s.price, s.status
  FROM public.break_spots s
  JOIN public.breaks b ON b.id = s.break_id
  WHERE s.break_id = p_break AND public.breaks_enabled() AND b.status IN ('open', 'full')
  ORDER BY s.sort, s.name;
$$;

-- Reserving: files a request and holds the spots, all or nothing. Only spots still available are
-- marked, so two people can never end up with the same one.
CREATE OR REPLACE FUNCTION public.reserve_break_spots(p_break uuid, p_spots uuid[], p_name text, p_email text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  br public.breaks%ROWTYPE;
  wanted int := cardinality(ARRAY(SELECT DISTINCT unnest(p_spots)));
  rid uuid;
  marked int;
  names jsonb;
  total numeric;
BEGIN
  IF NOT public.breaks_enabled() THEN
    RAISE EXCEPTION 'Breaks are closed.' USING ERRCODE = 'check_violation';
  END IF;
  SELECT * INTO br FROM public.breaks WHERE id = p_break;
  IF NOT FOUND OR br.status <> 'open' THEN
    RAISE EXCEPTION 'This break isn''t taking reservations.' USING ERRCODE = 'check_violation';
  END IF;
  IF wanted IS NULL OR wanted < 1 OR wanted > 40 THEN
    RAISE EXCEPTION 'Pick at least one spot.' USING ERRCODE = 'check_violation';
  END IF;

  SELECT jsonb_agg(s.name ORDER BY s.sort, s.name), sum(s.price) INTO names, total
  FROM public.break_spots s
  WHERE s.break_id = p_break AND s.id = ANY (p_spots) AND s.status = 'available';

  -- requests' own CHECKs validate the name and email.
  INSERT INTO public.requests (kind, name, email, data)
  VALUES ('break', btrim(p_name), btrim(p_email),
          jsonb_build_object('break_id', p_break, 'break', br.title, 'spots', coalesce(names, '[]'::jsonb), 'total', total))
  RETURNING id INTO rid;

  UPDATE public.break_spots
  SET status = 'requested', request_id = rid
  WHERE break_id = p_break AND id = ANY (p_spots) AND status = 'available';
  GET DIAGNOSTICS marked = ROW_COUNT;
  IF marked <> wanted THEN
    RAISE EXCEPTION 'Someone just grabbed one of those spots. Pick again.' USING ERRCODE = 'check_violation';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.breaks_enabled() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.public_break() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.public_break_spots(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.reserve_break_spots(uuid, uuid[], text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.breaks_enabled() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.public_break() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.public_break_spots(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_break_spots(uuid, uuid[], text, text) TO anon, authenticated;
