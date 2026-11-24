-- Pedido 25, passo 1: 10% welcome discount, approved at the card-show table.
--   welcome_discounts — one code per account (SC10-XXXXXX, no O/0/I/1), made by a trigger
--   when the profile is created; existing profiles get one here. The owner reads only theirs,
--   admins read all, nobody writes directly. Deleting the profile (and so the account) deletes it.
--   collector_code_lookup(code) / approve_welcome_discount(code) — admins only.
--   shop.welcome_discount_enabled / shop.welcome_discount_exclusions — Site content.

CREATE OR REPLACE FUNCTION public.new_welcome_code()
RETURNS text
LANGUAGE plpgsql
VOLATILE
SET search_path TO 'public', 'extensions'
AS $$
DECLARE
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; -- 32 chars: no O, 0, I, 1
  b bytea := extensions.gen_random_bytes(6);
  out text := 'SC10-';
BEGIN
  FOR i IN 0..5 LOOP
    out := out || substr(alphabet, (get_byte(b, i) % 32) + 1, 1);
  END LOOP;
  RETURN out;
END;
$$;

CREATE TABLE IF NOT EXISTS public.welcome_discounts (
  user_id    uuid PRIMARY KEY REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  code       text NOT NULL UNIQUE DEFAULT public.new_welcome_code(),
  created_at timestamptz NOT NULL DEFAULT now(),
  used_at    timestamptz,
  used_by    uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  CONSTRAINT welcome_discounts_code_format CHECK (code ~ '^SC10-[A-HJ-NP-Z2-9]{6}$'),
  CONSTRAINT welcome_discounts_used_by_needs_used_at CHECK (used_by IS NULL OR used_at IS NOT NULL)
);

ALTER TABLE public.welcome_discounts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Owner reads own welcome discount" ON public.welcome_discounts;
CREATE POLICY "Owner reads own welcome discount" ON public.welcome_discounts
  FOR SELECT TO authenticated USING (user_id = auth.uid());
DROP POLICY IF EXISTS "Admins read welcome discounts" ON public.welcome_discounts;
CREATE POLICY "Admins read welcome discounts" ON public.welcome_discounts
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));

REVOKE ALL ON public.welcome_discounts FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.welcome_discounts FROM authenticated;
GRANT SELECT ON public.welcome_discounts TO authenticated;

-- One code per new profile. Retries on the (astronomically rare) code collision.
CREATE OR REPLACE FUNCTION public.profiles_welcome_discount()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  FOR attempt IN 1..5 LOOP
    BEGIN
      INSERT INTO public.welcome_discounts (user_id) VALUES (NEW.user_id)
      ON CONFLICT (user_id) DO NOTHING;
      RETURN NEW;
    EXCEPTION WHEN unique_violation THEN
      -- code collision: try another
    END;
  END LOOP;
  RAISE EXCEPTION 'Could not create a welcome code.';
END;
$$;

DROP TRIGGER IF EXISTS profiles_welcome_discount ON public.profiles;
CREATE TRIGGER profiles_welcome_discount
  AFTER INSERT ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.profiles_welcome_discount();

-- Accounts that already exist.
INSERT INTO public.welcome_discounts (user_id)
SELECT user_id FROM public.profiles
ON CONFLICT (user_id) DO NOTHING;

-- Who a code belongs to, for the table screen. Admins only. NULL when the code doesn't exist.
CREATE OR REPLACE FUNCTION public.collector_code_lookup(_code text)
RETURNS TABLE (user_id uuid, handle text, display_name text, used_at timestamptz, is_self boolean)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Admins only.';
  END IF;
  RETURN QUERY
    SELECT w.user_id, p.handle, p.display_name, w.used_at, w.user_id = auth.uid()
    FROM public.welcome_discounts w
    JOIN public.profiles p ON p.user_id = w.user_id
    WHERE w.code = upper(btrim(_code));
END;
$$;

-- Marks a code used and says whose it was. Admins only; refuses unknown, used and own codes,
-- and refuses everything while shop.welcome_discount_enabled is off.
CREATE OR REPLACE FUNCTION public.approve_welcome_discount(_code text)
RETURNS TABLE (handle text, display_name text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  uid uuid := auth.uid();
  w public.welcome_discounts%ROWTYPE;
BEGIN
  IF NOT public.has_role(uid, 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Admins only.';
  END IF;
  IF COALESCE((SELECT (value->>'welcome_discount_enabled')::boolean FROM public.site_settings WHERE key = 'shop'), true) = false THEN
    RAISE EXCEPTION 'The welcome discount is switched off.';
  END IF;
  SELECT * INTO w FROM public.welcome_discounts WHERE code = upper(btrim(_code)) FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Code not found';
  END IF;
  IF w.user_id = uid THEN
    RAISE EXCEPTION 'You can''t approve your own code.';
  END IF;
  IF w.used_at IS NOT NULL THEN
    RAISE EXCEPTION 'Already used';
  END IF;
  UPDATE public.welcome_discounts SET used_at = now(), used_by = uid WHERE user_id = w.user_id;
  RETURN QUERY SELECT p.handle, p.display_name FROM public.profiles p WHERE p.user_id = w.user_id;
END;
$$;

REVOKE ALL ON FUNCTION public.new_welcome_code() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.profiles_welcome_discount() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.collector_code_lookup(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.approve_welcome_discount(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.collector_code_lookup(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.approve_welcome_discount(text) TO authenticated;

-- The two shop settings, only where they aren't set yet.
UPDATE public.site_settings
SET value = jsonb_build_object(
      'welcome_discount_enabled', true,
      'welcome_discount_exclusions', 'Prestianni and Enchanted cards'
    ) || value
WHERE key = 'shop';

NOTIFY pgrst, 'reload schema';
