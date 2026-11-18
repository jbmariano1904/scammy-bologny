-- Pedido 18 (name on the card): an optional display name, up to 30 characters. Same words nobody
-- may use as the handle; names that sound like the shop only for admins (the same trigger as
-- handles, now checking both). Customers can write it.
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS display_name text;
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_display_name_ok;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_display_name_ok CHECK (
  display_name IS NULL OR (
    char_length(btrim(display_name)) BETWEEN 1 AND 30
    AND display_name !~ '[[:cntrl:]]'
    AND display_name !~* '(fuck|shit|cunt|nigg|fagg|nazi|hitler|porn|whore|slut|caralho|merda|foda)'
  )
);

GRANT INSERT (display_name) ON public.profiles TO authenticated;
GRANT UPDATE (display_name) ON public.profiles TO authenticated;

CREATE OR REPLACE FUNCTION public.profiles_shop_handles()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (NEW.handle ~* '(scammy|admin|official)' OR coalesce(NEW.display_name, '') ~* '(scammy|admin|official)')
     AND NOT has_role(NEW.user_id, 'admin'::app_role) THEN
    RAISE EXCEPTION 'That name is reserved for the shop.' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS profiles_shop_handles ON public.profiles;
CREATE TRIGGER profiles_shop_handles
  BEFORE INSERT OR UPDATE OF handle, display_name ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.profiles_shop_handles();

DROP FUNCTION IF EXISTS public.public_profile(text);
CREATE FUNCTION public.public_profile(p_handle text)
RETURNS TABLE (handle text, club text, collects text, looking_for text, collector_number integer, level_override text, display_name text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.handle, p.club, p.collects, p.looking_for, p.collector_number, p.level_override, p.display_name
  FROM public.profiles p
  WHERE lower(p.handle) = lower(p_handle) AND p.vault_public;
$$;

REVOKE ALL ON FUNCTION public.public_profile(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.public_profile(text) TO anon, authenticated;
