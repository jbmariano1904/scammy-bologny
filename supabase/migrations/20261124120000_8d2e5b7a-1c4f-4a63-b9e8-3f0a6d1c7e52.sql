-- Pedido 25, passo 8: card-show badges.
--   events       — the card shows. Everyone reads; admins write. At most one active.
--   event_badges — who got which badge, and whether they used its offer. The owner reads theirs,
--                  admins read all and are the only ones who write. Deleting the profile (and so
--                  the account) deletes them.
--   profiles.badges_public — "Show my badges on my public card", off by default.
--   public_badges(handle) — the badges of a public vault whose owner switched that on.
--   award_event_badge(code, event) / use_event_offer(code, event) — admins only, by the
--   collector's personal code (the same QR as the welcome discount).

CREATE TABLE IF NOT EXISTS public.events (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name             text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 60),
  starts_on        date NOT NULL,
  ends_on          date NOT NULL,
  city             text CHECK (city IS NULL OR char_length(btrim(city)) BETWEEN 1 AND 60),
  badge_image_url  text CHECK (badge_image_url IS NULL OR badge_image_url ~ '^https://'),
  offer_text       text CHECK (offer_text IS NULL OR char_length(btrim(offer_text)) BETWEEN 1 AND 120),
  offer_expires_on date,
  active           boolean NOT NULL DEFAULT false,
  created_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT events_dates CHECK (ends_on >= starts_on)
);
CREATE UNIQUE INDEX IF NOT EXISTS events_one_active ON public.events (active) WHERE active;

ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Everyone reads events" ON public.events;
CREATE POLICY "Everyone reads events" ON public.events FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "Admins write events" ON public.events;
CREATE POLICY "Admins write events" ON public.events FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));
GRANT SELECT ON public.events TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.events TO authenticated;

CREATE TABLE IF NOT EXISTS public.event_badges (
  event_id      uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  user_id       uuid NOT NULL REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  awarded_at    timestamptz NOT NULL DEFAULT now(),
  awarded_by    uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  offer_used_at timestamptz,
  offer_used_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  PRIMARY KEY (event_id, user_id)
);
CREATE INDEX IF NOT EXISTS event_badges_user ON public.event_badges (user_id);

ALTER TABLE public.event_badges ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Owner reads own badges" ON public.event_badges;
CREATE POLICY "Owner reads own badges" ON public.event_badges FOR SELECT TO authenticated
  USING (user_id = auth.uid());
DROP POLICY IF EXISTS "Admins read badges" ON public.event_badges;
CREATE POLICY "Admins read badges" ON public.event_badges FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role));
DROP POLICY IF EXISTS "Admins delete badges" ON public.event_badges;
CREATE POLICY "Admins delete badges" ON public.event_badges FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role));
REVOKE ALL ON public.event_badges FROM anon;
REVOKE INSERT, UPDATE ON public.event_badges FROM authenticated;
GRANT SELECT, DELETE ON public.event_badges TO authenticated;

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS badges_public boolean NOT NULL DEFAULT false;
GRANT UPDATE (badges_public) ON public.profiles TO authenticated;

-- The collector a personal code belongs to; refuses non-admins, unknown codes and the admin's own.
CREATE OR REPLACE FUNCTION public.collector_by_code(_code text)
RETURNS uuid
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  who uuid;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Admins only.';
  END IF;
  SELECT user_id INTO who FROM public.welcome_discounts WHERE code = upper(btrim(_code));
  IF who IS NULL THEN
    RAISE EXCEPTION 'Code not found';
  END IF;
  IF who = auth.uid() THEN
    RAISE EXCEPTION 'You can''t use your own code.';
  END IF;
  RETURN who;
END;
$$;

CREATE OR REPLACE FUNCTION public.award_event_badge(_code text, _event_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  who uuid := public.collector_by_code(_code);
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.events WHERE id = _event_id) THEN
    RAISE EXCEPTION 'Event not found';
  END IF;
  INSERT INTO public.event_badges (event_id, user_id, awarded_by)
  VALUES (_event_id, who, auth.uid())
  ON CONFLICT (event_id, user_id) DO NOTHING;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Badge already given';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.use_event_offer(_code text, _event_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  who uuid := public.collector_by_code(_code);
  e public.events%ROWTYPE;
  b public.event_badges%ROWTYPE;
BEGIN
  SELECT * INTO e FROM public.events WHERE id = _event_id;
  IF NOT FOUND OR e.offer_text IS NULL THEN
    RAISE EXCEPTION 'No offer for this event';
  END IF;
  SELECT * INTO b FROM public.event_badges WHERE event_id = _event_id AND user_id = who FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'No badge for this event';
  END IF;
  IF b.offer_used_at IS NOT NULL THEN
    RAISE EXCEPTION 'Offer already used';
  END IF;
  IF e.offer_expires_on IS NOT NULL AND e.offer_expires_on < (now() AT TIME ZONE 'Europe/Lisbon')::date THEN
    RAISE EXCEPTION 'Offer expired';
  END IF;
  UPDATE public.event_badges SET offer_used_at = now(), offer_used_by = auth.uid()
  WHERE event_id = _event_id AND user_id = who;
END;
$$;

-- Public card: only for a public vault whose owner switched badges on. Same "nothing" otherwise.
CREATE OR REPLACE FUNCTION public.public_badges(_handle text)
RETURNS TABLE (event_id uuid, name text, starts_on date, badge_image_url text, awarded_at timestamptz)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT e.id, e.name, e.starts_on, e.badge_image_url, b.awarded_at
  FROM public.profiles p
  JOIN public.event_badges b ON b.user_id = p.user_id
  JOIN public.events e ON e.id = b.event_id
  WHERE lower(p.handle) = lower(_handle) AND p.vault_public AND p.badges_public
  ORDER BY b.awarded_at;
$$;

REVOKE ALL ON FUNCTION public.collector_by_code(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.award_event_badge(text, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.use_event_offer(text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.award_event_badge(text, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.use_event_offer(text, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.public_badges(text) TO anon, authenticated;

-- The first card show. Its badge is the event's own logo, served by the site.
INSERT INTO public.events (name, starts_on, ends_on, city, badge_image_url, active)
SELECT 'Stadium Card Show', DATE '2026-11-27', DATE '2026-11-28', NULL,
       'https://scammycollectors.com/badges/stadium-card-show-2026.png', true
WHERE NOT EXISTS (SELECT 1 FROM public.events WHERE name = 'Stadium Card Show' AND starts_on = DATE '2026-11-27');

NOTIFY pgrst, 'reload schema';
