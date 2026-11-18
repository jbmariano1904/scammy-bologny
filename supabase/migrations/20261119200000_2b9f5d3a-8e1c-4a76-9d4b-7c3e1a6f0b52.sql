-- Pedido 18 (logo on the card): admins can put a PNG in the middle of a collector card instead of
-- the emblem. The file lives in community-photos (public read, admins write), folder
-- collector-logos/. profiles.center_logo holds its path; customers can't write it (not in their
-- grants) — only set_profile_logo(), admins only, changes it.
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS center_logo text;
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_center_logo_path;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_center_logo_path
  CHECK (center_logo IS NULL OR center_logo ~ '^collector-logos/[A-Za-z0-9_.-]+\.png$');

CREATE OR REPLACE FUNCTION public.set_profile_logo(p_user uuid, p_path text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Admins only.' USING ERRCODE = 'insufficient_privilege';
  END IF;
  UPDATE public.profiles SET center_logo = p_path, updated_at = now() WHERE user_id = p_user;
END;
$$;

REVOKE ALL ON FUNCTION public.set_profile_logo(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.set_profile_logo(uuid, text) TO authenticated;

DROP FUNCTION IF EXISTS public.public_profile(text);
CREATE FUNCTION public.public_profile(p_handle text)
RETURNS TABLE (handle text, club text, collects text, looking_for text, collector_number integer, level_override text, display_name text, center_logo text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.handle, p.club, p.collects, p.looking_for, p.collector_number, p.level_override, p.display_name, p.center_logo
  FROM public.profiles p
  WHERE lower(p.handle) = lower(p_handle) AND p.vault_public;
$$;

REVOKE ALL ON FUNCTION public.public_profile(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.public_profile(text) TO anon, authenticated;
