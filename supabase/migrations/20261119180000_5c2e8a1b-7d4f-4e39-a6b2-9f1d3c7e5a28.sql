-- Pedido 18 (levels by hand): a level chosen by an admin overrides the one worked out from
-- purchases. Stored by name in profiles.level_override (NULL = automatic). Customers can't write
-- it: the column isn't in their INSERT/UPDATE grants, and only set_profile_level() — admins
-- only — changes it. Admins can now read every profile, for the "Collectors" tab.
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS level_override text;
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_level_override_len;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_level_override_len
  CHECK (level_override IS NULL OR char_length(btrim(level_override)) BETWEEN 1 AND 30);

DROP POLICY IF EXISTS "Admins read profiles" ON public.profiles;
CREATE POLICY "Admins read profiles" ON public.profiles FOR SELECT TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE OR REPLACE FUNCTION public.set_profile_level(p_user uuid, p_level text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Admins only.' USING ERRCODE = 'insufficient_privilege';
  END IF;
  UPDATE public.profiles
  SET level_override = nullif(btrim(coalesce(p_level, '')), ''), updated_at = now()
  WHERE user_id = p_user;
END;
$$;

REVOKE ALL ON FUNCTION public.set_profile_level(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.set_profile_level(uuid, text) TO authenticated;

-- The public vault shows the level too, so it needs the override.
DROP FUNCTION IF EXISTS public.public_profile(text);
CREATE FUNCTION public.public_profile(p_handle text)
RETURNS TABLE (handle text, club text, collects text, looking_for text, collector_number integer, level_override text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.handle, p.club, p.collects, p.looking_for, p.collector_number, p.level_override
  FROM public.profiles p
  WHERE lower(p.handle) = lower(p_handle) AND p.vault_public;
$$;

REVOKE ALL ON FUNCTION public.public_profile(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.public_profile(text) TO anon, authenticated;
