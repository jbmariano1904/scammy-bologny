-- Pedido 18 (correction): admins may use handles that sound like the shop ("scammycollectors");
-- customers still can't — anything containing scammy, admin or official stays out of their
-- reach, taken or not. A CHECK can't look at user_roles, so that part moves to a trigger;
-- the CHECK keeps only the words nobody may use.
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_handle_allowed;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_handle_allowed CHECK (
  handle !~* '(fuck|shit|cunt|nigg|fagg|nazi|hitler|porn|whore|slut|caralho|merda|foda)'
);

CREATE OR REPLACE FUNCTION public.profiles_shop_handles()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.handle ~* '(scammy|admin|official)' AND NOT has_role(NEW.user_id, 'admin'::app_role) THEN
    RAISE EXCEPTION 'That handle is reserved for the shop.' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS profiles_shop_handles ON public.profiles;
CREATE TRIGGER profiles_shop_handles
  BEFORE INSERT OR UPDATE OF handle ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.profiles_shop_handles();
