-- Pedido 19, item 1: cards from the customer's own collection, in their vault. Never mistaken for
-- a card the shop certified: they have no certificate, no wallet pass, and always carry
-- "From my collection".
--
-- Status: 'private' (vault private), 'pending' (vault public, waiting for the admin), 'approved'
-- (shown on the public vault), 'rejected' (with an optional note the owner sees). The customer
-- never sets it: triggers do, from the vault switch and from edits; only the admin approves or
-- rejects (review_collection_card). Up to 50 cards per customer.
--
-- Photos: originals in the private bucket collection-photos (<user>/...). On approval the admin
-- copies them to collection-public (public read). The owner may delete — never add — files in
-- their own folder there, so public copies can go straight away when a card is deleted or edited,
-- or the vault turns private.

CREATE TABLE IF NOT EXISTS public.collection_cards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  name text NOT NULL,
  card_number text,
  collection text,
  front_path text NOT NULL,
  back_path text,
  sort integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'private',
  review_note text,
  public_front text,
  public_back text,
  reviewed_at timestamptz,
  photos_deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT collection_cards_name_len CHECK (char_length(btrim(name)) BETWEEN 1 AND 120),
  CONSTRAINT collection_cards_number_len CHECK (card_number IS NULL OR char_length(btrim(card_number)) BETWEEN 1 AND 30),
  CONSTRAINT collection_cards_collection_len CHECK (collection IS NULL OR char_length(btrim(collection)) BETWEEN 1 AND 120),
  CONSTRAINT collection_cards_status_check CHECK (status IN ('private', 'pending', 'approved', 'rejected')),
  CONSTRAINT collection_cards_note_len CHECK (review_note IS NULL OR char_length(review_note) <= 200),
  CONSTRAINT collection_cards_paths CHECK (
    front_path ~ '^[0-9a-f-]{36}/[A-Za-z0-9_.-]+\.(jpg|webp)$'
    AND (back_path IS NULL OR back_path ~ '^[0-9a-f-]{36}/[A-Za-z0-9_.-]+\.(jpg|webp)$')
  ),
  CONSTRAINT collection_cards_approved_public CHECK (status <> 'approved' OR public_front IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS idx_collection_cards_user ON public.collection_cards (user_id, sort);
CREATE INDEX IF NOT EXISTS idx_collection_cards_pending ON public.collection_cards (status) WHERE status = 'pending';

ALTER TABLE public.collection_cards ENABLE ROW LEVEL SECURITY;

-- Owners: their own rows only; photos only from their own folder.
DROP POLICY IF EXISTS "Owners read their collection" ON public.collection_cards;
CREATE POLICY "Owners read their collection" ON public.collection_cards FOR SELECT TO authenticated
  USING (user_id = auth.uid());
DROP POLICY IF EXISTS "Owners add to their collection" ON public.collection_cards;
CREATE POLICY "Owners add to their collection" ON public.collection_cards FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND front_path LIKE auth.uid()::text || '/%'
    AND (back_path IS NULL OR back_path LIKE auth.uid()::text || '/%')
  );
DROP POLICY IF EXISTS "Owners edit their collection" ON public.collection_cards;
CREATE POLICY "Owners edit their collection" ON public.collection_cards FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (
    user_id = auth.uid()
    AND front_path LIKE auth.uid()::text || '/%'
    AND (back_path IS NULL OR back_path LIKE auth.uid()::text || '/%')
  );
DROP POLICY IF EXISTS "Owners delete from their collection" ON public.collection_cards;
CREATE POLICY "Owners delete from their collection" ON public.collection_cards FOR DELETE TO authenticated
  USING (user_id = auth.uid());

-- Admins: read and delete everything; status only through review_collection_card().
DROP POLICY IF EXISTS "Admins read collections" ON public.collection_cards;
CREATE POLICY "Admins read collections" ON public.collection_cards FOR SELECT TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));
DROP POLICY IF EXISTS "Admins delete collection cards" ON public.collection_cards;
CREATE POLICY "Admins delete collection cards" ON public.collection_cards FOR DELETE TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

-- The customer writes only the card's content and its place in the vault.
REVOKE ALL ON public.collection_cards FROM anon;
REVOKE INSERT, UPDATE ON public.collection_cards FROM authenticated;
GRANT SELECT, DELETE ON public.collection_cards TO authenticated;
GRANT INSERT (user_id, name, card_number, collection, front_path, back_path, sort) ON public.collection_cards TO authenticated;
GRANT UPDATE (name, card_number, collection, front_path, back_path, sort) ON public.collection_cards TO authenticated;

-- New card: at most 50 per customer; status from the vault switch, never from the customer.
CREATE OR REPLACE FUNCTION public.collection_cards_before_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (SELECT count(*) FROM public.collection_cards WHERE user_id = NEW.user_id) >= 50 THEN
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

DROP TRIGGER IF EXISTS collection_cards_before_insert ON public.collection_cards;
CREATE TRIGGER collection_cards_before_insert
  BEFORE INSERT ON public.collection_cards
  FOR EACH ROW EXECUTE FUNCTION public.collection_cards_before_insert();

-- Edited content goes back for review (or back to private) and loses its public copy.
CREATE OR REPLACE FUNCTION public.collection_cards_before_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.name IS DISTINCT FROM OLD.name
     OR NEW.card_number IS DISTINCT FROM OLD.card_number
     OR NEW.collection IS DISTINCT FROM OLD.collection
     OR NEW.front_path IS DISTINCT FROM OLD.front_path
     OR NEW.back_path IS DISTINCT FROM OLD.back_path THEN
    NEW.status := CASE WHEN EXISTS (SELECT 1 FROM public.profiles WHERE user_id = NEW.user_id AND vault_public)
                       THEN 'pending' ELSE 'private' END;
    NEW.review_note := NULL;
    NEW.public_front := NULL;
    NEW.public_back := NULL;
    NEW.reviewed_at := NULL;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS collection_cards_before_update ON public.collection_cards;
CREATE TRIGGER collection_cards_before_update
  BEFORE UPDATE ON public.collection_cards
  FOR EACH ROW EXECUTE FUNCTION public.collection_cards_before_update();

-- The vault switch: public sends private cards for review (it approves nothing); private takes
-- everything off the public vault.
CREATE OR REPLACE FUNCTION public.profiles_vault_collection()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.vault_public AND NOT OLD.vault_public THEN
    UPDATE public.collection_cards SET status = 'pending'
    WHERE user_id = NEW.user_id AND status = 'private';
  ELSIF OLD.vault_public AND NOT NEW.vault_public THEN
    UPDATE public.collection_cards
    SET status = 'private', public_front = NULL, public_back = NULL, reviewed_at = NULL
    WHERE user_id = NEW.user_id AND status IN ('pending', 'approved');
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS profiles_vault_collection ON public.profiles;
CREATE TRIGGER profiles_vault_collection
  AFTER UPDATE OF vault_public ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.profiles_vault_collection();

-- Admins only: approve (with the public copies) or reject (with an optional note).
CREATE OR REPLACE FUNCTION public.review_collection_card(
  p_id uuid, p_status text, p_note text, p_public_front text, p_public_back text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  c public.collection_cards%ROWTYPE;
BEGIN
  IF NOT has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Admins only.' USING ERRCODE = 'insufficient_privilege';
  END IF;
  SELECT * INTO c FROM public.collection_cards WHERE id = p_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'That card is gone.' USING ERRCODE = 'no_data_found';
  END IF;
  IF p_status = 'approved' THEN
    IF c.status <> 'pending' THEN
      RAISE EXCEPTION 'Only cards waiting for review can be approved.' USING ERRCODE = 'check_violation';
    END IF;
    IF p_public_front IS NULL OR p_public_front NOT LIKE c.user_id::text || '/%' THEN
      RAISE EXCEPTION 'The public copy is missing.' USING ERRCODE = 'check_violation';
    END IF;
    UPDATE public.collection_cards
    SET status = 'approved', review_note = NULL, public_front = p_public_front,
        public_back = p_public_back, reviewed_at = now()
    WHERE id = p_id;
  ELSIF p_status = 'rejected' THEN
    UPDATE public.collection_cards
    SET status = 'rejected', review_note = nullif(btrim(coalesce(p_note, '')), ''),
        public_front = NULL, public_back = NULL, reviewed_at = now()
    WHERE id = p_id;
  ELSE
    RAISE EXCEPTION 'Approve or reject.' USING ERRCODE = 'check_violation';
  END IF;
END;
$$;

-- Admins only: after the 3-month clean-up of a rejected card's photos.
CREATE OR REPLACE FUNCTION public.mark_collection_photos_deleted(p_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Admins only.' USING ERRCODE = 'insufficient_privilege';
  END IF;
  UPDATE public.collection_cards SET photos_deleted_at = now() WHERE id = p_id AND status = 'rejected';
END;
$$;

-- The public vault: approved cards of public vaults, only what the vault shows.
CREATE OR REPLACE FUNCTION public.public_collection(p_handle text)
RETURNS TABLE (id uuid, name text, card_number text, collection text, public_front text, public_back text, sort integer)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT c.id, c.name, c.card_number, c.collection, c.public_front, c.public_back, c.sort
  FROM public.collection_cards c
  JOIN public.profiles p ON p.user_id = c.user_id
  WHERE lower(p.handle) = lower(p_handle) AND p.vault_public
    AND c.status = 'approved' AND c.public_front IS NOT NULL
  ORDER BY c.sort, c.created_at;
$$;

REVOKE ALL ON FUNCTION public.review_collection_card(uuid, text, text, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.mark_collection_photos_deleted(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.public_collection(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.review_collection_card(uuid, text, text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.mark_collection_photos_deleted(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.public_collection(text) TO anon, authenticated;

-- The shop's cards on the public vault now carry their certificate code too (the /cert page is
-- already public). Still only for public vaults.
DROP FUNCTION IF EXISTS public.public_vault(text);
CREATE FUNCTION public.public_vault(p_handle text)
RETURNS TABLE (card_id uuid, cert_code text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT DISTINCT ON (pu.card_id) pu.card_id, pu.cert_code
  FROM public.profiles pr
  JOIN public.purchases pu ON pu.user_id = pr.user_id
  WHERE lower(pr.handle) = lower(p_handle) AND pr.vault_public
  ORDER BY pu.card_id, pu.purchased_at;
$$;

REVOKE ALL ON FUNCTION public.public_vault(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.public_vault(text) TO anon, authenticated;

-- ── Storage ─────────────────────────────────────────────────────────────────────────────────
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('collection-photos', 'collection-photos', false, 5242880, ARRAY['image/jpeg', 'image/webp'])
ON CONFLICT (id) DO UPDATE SET public = false, file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('collection-public', 'collection-public', true, 5242880, ARRAY['image/jpeg', 'image/webp'])
ON CONFLICT (id) DO UPDATE SET public = true, file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Private originals: the owner uploads, opens and deletes in their own folder; admins open and delete.
DROP POLICY IF EXISTS "Owners upload collection photos" ON storage.objects;
CREATE POLICY "Owners upload collection photos" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'collection-photos' AND (storage.foldername(name))[1] = auth.uid()::text);
DROP POLICY IF EXISTS "Owners and admins read collection photos" ON storage.objects;
CREATE POLICY "Owners and admins read collection photos" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'collection-photos' AND ((storage.foldername(name))[1] = auth.uid()::text OR has_role(auth.uid(), 'admin'::app_role)));
DROP POLICY IF EXISTS "Owners and admins delete collection photos" ON storage.objects;
CREATE POLICY "Owners and admins delete collection photos" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'collection-photos' AND ((storage.foldername(name))[1] = auth.uid()::text OR has_role(auth.uid(), 'admin'::app_role)));

-- Public copies: only admins add them; the owner can only take their own down.
DROP POLICY IF EXISTS "Admins publish collection photos" ON storage.objects;
CREATE POLICY "Admins publish collection photos" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'collection-public' AND has_role(auth.uid(), 'admin'::app_role));
DROP POLICY IF EXISTS "Owners and admins see public collection photos" ON storage.objects;
CREATE POLICY "Owners and admins see public collection photos" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'collection-public' AND ((storage.foldername(name))[1] = auth.uid()::text OR has_role(auth.uid(), 'admin'::app_role)));
DROP POLICY IF EXISTS "Owners and admins remove public collection photos" ON storage.objects;
CREATE POLICY "Owners and admins remove public collection photos" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'collection-public' AND ((storage.foldername(name))[1] = auth.uid()::text OR has_role(auth.uid(), 'admin'::app_role)));
