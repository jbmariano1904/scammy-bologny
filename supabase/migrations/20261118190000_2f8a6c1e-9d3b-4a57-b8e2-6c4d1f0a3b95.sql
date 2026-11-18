-- Pedido 16, item 1: collector accounts. One profile per signed-in user. Each user reads and
-- changes only their own; public pages get a few fields, and only of people who made their
-- vault public, through public_profile(). Nothing here exposes an email.
CREATE SEQUENCE IF NOT EXISTS public.collector_number_seq START 1;

CREATE TABLE IF NOT EXISTS public.profiles (
  user_id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  handle text NOT NULL,
  club text,
  collects text NOT NULL DEFAULT 'both',
  looking_for text,
  collector_number integer NOT NULL DEFAULT nextval('public.collector_number_seq'),
  vault_public boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT profiles_handle_format CHECK (handle ~ '^[A-Za-z0-9_]{3,22}$'),
  CONSTRAINT profiles_collects_check CHECK (collects IN ('football', 'tcg', 'both')),
  CONSTRAINT profiles_club_len CHECK (club IS NULL OR char_length(btrim(club)) BETWEEN 1 AND 60),
  CONSTRAINT profiles_looking_for_len CHECK (looking_for IS NULL OR char_length(looking_for) <= 80),
  CONSTRAINT profiles_collector_number_key UNIQUE (collector_number)
);
ALTER SEQUENCE public.collector_number_seq OWNED BY public.profiles.collector_number;

-- Handles are unique however they're capitalised: "Ripper" and "ripper" are the same person.
CREATE UNIQUE INDEX IF NOT EXISTS profiles_handle_lower_key ON public.profiles (lower(handle));

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read their own profile" ON public.profiles;
CREATE POLICY "Users read their own profile"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Users create their own profile" ON public.profiles;
CREATE POLICY "Users create their own profile"
  ON public.profiles FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Users update their own profile" ON public.profiles;
CREATE POLICY "Users update their own profile"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- The collector number is the shop's to hand out: users can't pick it or change it later.
REVOKE ALL ON public.profiles FROM anon, authenticated;
GRANT SELECT ON public.profiles TO authenticated;
GRANT INSERT (user_id, handle, club, collects, looking_for, vault_public) ON public.profiles TO authenticated;
GRANT UPDATE (handle, club, collects, looking_for, vault_public, updated_at) ON public.profiles TO authenticated;

DROP TRIGGER IF EXISTS update_profiles_updated_at ON public.profiles;
CREATE TRIGGER update_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- For /v/<handle>: the public card of someone who made their vault public. Same answer
-- (nothing) for a private vault and for a handle that doesn't exist.
CREATE OR REPLACE FUNCTION public.public_profile(p_handle text)
RETURNS TABLE (handle text, club text, collects text, looking_for text, collector_number integer)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.handle, p.club, p.collects, p.looking_for, p.collector_number
  FROM public.profiles p
  WHERE lower(p.handle) = lower(p_handle) AND p.vault_public;
$$;

REVOKE ALL ON FUNCTION public.public_profile(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.public_profile(text) TO anon, authenticated;

-- "Delete my account": removes the signed-in user's login (and with it, by cascade, their
-- profile). Refused for admins, so the shop's own login can't be wiped from /account.
-- Purchases (Pedido 16, item 3) are unlinked, not deleted: the shop keeps its sales record.
CREATE OR REPLACE FUNCTION public.delete_my_account()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Not signed in.';
  END IF;
  IF has_role(uid, 'admin'::app_role) THEN
    RAISE EXCEPTION 'The admin account can''t be deleted from here.';
  END IF;
  DELETE FROM public.profiles WHERE user_id = uid;
  DELETE FROM auth.users WHERE id = uid;
END;
$$;

REVOKE ALL ON FUNCTION public.delete_my_account() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.delete_my_account() TO authenticated;
