-- Pedido 20, item 1: rejecting a card from a customer's collection deletes it on the spot — the row
-- now, the photos right after (the database can't delete files: review_collection_card returns the
-- paths and the admin's browser removes them). The customer keeps a light notice: the card's name
-- and the admin's note, which they can close. Notices are kept 12 months.

-- The notices.
CREATE TABLE IF NOT EXISTS public.collection_rejections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  card_name text NOT NULL,
  note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  dismissed_at timestamptz,
  CONSTRAINT collection_rejections_name_len CHECK (char_length(btrim(card_name)) BETWEEN 1 AND 120),
  CONSTRAINT collection_rejections_note_len CHECK (note IS NULL OR char_length(note) <= 200)
);

CREATE INDEX IF NOT EXISTS idx_collection_rejections_user ON public.collection_rejections (user_id, created_at DESC);

ALTER TABLE public.collection_rejections ENABLE ROW LEVEL SECURITY;

-- The owner sees their own (for 12 months) and can only close them; admins see all.
DROP POLICY IF EXISTS "Owners read their rejection notices" ON public.collection_rejections;
CREATE POLICY "Owners read their rejection notices" ON public.collection_rejections FOR SELECT TO authenticated
  USING (user_id = auth.uid() AND created_at > now() - interval '12 months');
DROP POLICY IF EXISTS "Owners close their rejection notices" ON public.collection_rejections;
CREATE POLICY "Owners close their rejection notices" ON public.collection_rejections FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid() AND dismissed_at IS NOT NULL);
DROP POLICY IF EXISTS "Admins read rejection notices" ON public.collection_rejections;
CREATE POLICY "Admins read rejection notices" ON public.collection_rejections FOR SELECT TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

REVOKE ALL ON public.collection_rejections FROM anon, authenticated;
GRANT SELECT ON public.collection_rejections TO authenticated;
GRANT UPDATE (dismissed_at) ON public.collection_rejections TO authenticated;

-- Closing stamps the time; a closed notice can't be reopened.
CREATE OR REPLACE FUNCTION public.collection_rejections_close()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF OLD.dismissed_at IS NOT NULL THEN
    NEW.dismissed_at := OLD.dismissed_at;
  ELSIF NEW.dismissed_at IS NOT NULL THEN
    NEW.dismissed_at := now();
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS collection_rejections_close ON public.collection_rejections;
CREATE TRIGGER collection_rejections_close
  BEFORE UPDATE ON public.collection_rejections
  FOR EACH ROW EXECUTE FUNCTION public.collection_rejections_close();

-- Photo paths whose removal failed after a rejection, for the admin to clear later. Admins only.
CREATE TABLE IF NOT EXISTS public.collection_orphan_photos (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  bucket text NOT NULL,
  path text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT collection_orphan_photos_bucket CHECK (bucket IN ('collection-photos', 'collection-public')),
  CONSTRAINT collection_orphan_photos_unique UNIQUE (bucket, path)
);

ALTER TABLE public.collection_orphan_photos ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.collection_orphan_photos FROM anon;
DROP POLICY IF EXISTS "Admins manage orphan photos" ON public.collection_orphan_photos;
CREATE POLICY "Admins manage orphan photos" ON public.collection_orphan_photos FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- Notices older than 12 months go, closed or not. Called on every rejection and when the admin
-- opens Collections (there's no scheduler here).
CREATE OR REPLACE FUNCTION public.purge_old_collection_rejections()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Admins only.' USING ERRCODE = 'insufficient_privilege';
  END IF;
  DELETE FROM public.collection_rejections WHERE created_at < now() - interval '12 months';
END;
$$;

-- Approve as before; reject now = notice + delete the row, in one go, returning the photo paths.
DROP FUNCTION IF EXISTS public.review_collection_card(uuid, text, text, text, text);
CREATE FUNCTION public.review_collection_card(
  p_id uuid, p_status text, p_note text, p_public_front text, p_public_back text
)
RETURNS TABLE (bucket text, path text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
#variable_conflict use_column
DECLARE
  c public.collection_cards%ROWTYPE;
BEGIN
  IF NOT has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Admins only.' USING ERRCODE = 'insufficient_privilege';
  END IF;
  SELECT * INTO c FROM public.collection_cards WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'That card is gone.' USING ERRCODE = 'no_data_found';
  END IF;
  IF c.status <> 'pending' THEN
    RAISE EXCEPTION 'Only cards waiting for review can be approved or rejected.' USING ERRCODE = 'check_violation';
  END IF;

  IF p_status = 'approved' THEN
    IF p_public_front IS NULL OR p_public_front NOT LIKE c.user_id::text || '/%' THEN
      RAISE EXCEPTION 'The public copy is missing.' USING ERRCODE = 'check_violation';
    END IF;
    UPDATE public.collection_cards
    SET status = 'approved', review_note = NULL, public_front = p_public_front,
        public_back = p_public_back, reviewed_at = now()
    WHERE id = p_id;
    RETURN;
  ELSIF p_status = 'rejected' THEN
    INSERT INTO public.collection_rejections (user_id, card_name, note)
    VALUES (c.user_id, left(btrim(c.name), 120), nullif(left(btrim(coalesce(p_note, '')), 200), ''));
    DELETE FROM public.collection_cards WHERE id = p_id;
    DELETE FROM public.collection_rejections WHERE created_at < now() - interval '12 months';
    RETURN QUERY
      SELECT x.bucket, x.path FROM (VALUES
        ('collection-photos', c.front_path),
        ('collection-photos', c.back_path),
        ('collection-public', c.public_front),
        ('collection-public', c.public_back)
      ) AS x (bucket, path)
      WHERE x.path IS NOT NULL;
  ELSE
    RAISE EXCEPTION 'Approve or reject.' USING ERRCODE = 'check_violation';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.review_collection_card(uuid, text, text, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.purge_old_collection_rejections() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.review_collection_card(uuid, text, text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.purge_old_collection_rejections() TO authenticated;

-- The 50-card limit counts only cards that are still in the vault.
CREATE OR REPLACE FUNCTION public.collection_cards_before_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (SELECT count(*) FROM public.collection_cards
      WHERE user_id = NEW.user_id AND status <> 'rejected') >= 50 THEN
    RAISE EXCEPTION 'Your vault holds 50 cards from your collection at most.' USING ERRCODE = 'check_violation';
  END IF;
  NEW.status := CASE WHEN EXISTS (SELECT 1 FROM public.profiles WHERE user_id = NEW.user_id AND vault_public)
                     THEN 'pending' ELSE 'private' END;
  NEW.review_note := NULL;
  NEW.public_front := NULL;
  NEW.public_back := NULL;
  NEW.reviewed_at := NULL;
  NEW.photos_deleted_at := NULL;
  NEW.created_at := now();
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;
