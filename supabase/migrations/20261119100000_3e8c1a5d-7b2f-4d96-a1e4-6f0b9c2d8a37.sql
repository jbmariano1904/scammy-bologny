-- Pedido 17, item 1: "Appraise my card". Visitors send a card, up to 4 photos (into the private
-- sell-photos bucket, under appraise/), an optional display name, their email and their consent
-- to publication. Only the admin reads them, writes the appraisal and publishes or rejects.
-- The public only ever sees published ones, through published_appraisals() — never the email,
-- never the private photos. On publishing, the admin copies the main photo into the new public
-- bucket community-photos.
CREATE TABLE IF NOT EXISTS public.appraisals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  card text NOT NULL,
  photos text[] NOT NULL DEFAULT '{}',
  display_name text,
  email text NOT NULL,
  consent boolean NOT NULL,
  value_min numeric,
  value_max numeric,
  verdict text,
  note text,
  status text NOT NULL DEFAULT 'pending',
  public_photo text,
  created_at timestamptz NOT NULL DEFAULT now(),
  published_at timestamptz,
  CONSTRAINT appraisals_card_len CHECK (char_length(btrim(card)) BETWEEN 1 AND 300),
  CONSTRAINT appraisals_photos_len CHECK (cardinality(photos) BETWEEN 1 AND 4),
  CONSTRAINT appraisals_name_len CHECK (display_name IS NULL OR char_length(btrim(display_name)) BETWEEN 1 AND 40),
  CONSTRAINT appraisals_email_len CHECK (char_length(email) BETWEEN 3 AND 254),
  CONSTRAINT appraisals_email_format CHECK (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  CONSTRAINT appraisals_consent CHECK (consent),
  CONSTRAINT appraisals_values CHECK (
    (value_min IS NULL OR value_min >= 0)
    AND (value_max IS NULL OR value_max >= 0)
    AND (value_min IS NULL OR value_max IS NULL OR value_max >= value_min)
  ),
  CONSTRAINT appraisals_verdict_check CHECK (verdict IS NULL OR verdict IN ('Hold', 'Grade it', 'Sell now')),
  CONSTRAINT appraisals_note_len CHECK (note IS NULL OR char_length(note) <= 280),
  CONSTRAINT appraisals_status_check CHECK (status IN ('pending', 'published', 'rejected')),
  -- A published appraisal is a complete one.
  CONSTRAINT appraisals_published_complete CHECK (
    status <> 'published'
    OR (value_min IS NOT NULL AND value_max IS NOT NULL AND verdict IS NOT NULL
        AND public_photo IS NOT NULL AND published_at IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_appraisals_created_at ON public.appraisals (created_at DESC);

ALTER TABLE public.appraisals ENABLE ROW LEVEL SECURITY;

-- Visitors only send: always pending, with none of the admin's fields filled in, photos only
-- from the appraise/ folder, and dated now.
DROP POLICY IF EXISTS "Anyone can send appraisals" ON public.appraisals;
CREATE POLICY "Anyone can send appraisals"
  ON public.appraisals FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    status = 'pending'
    AND value_min IS NULL AND value_max IS NULL AND verdict IS NULL AND note IS NULL
    AND public_photo IS NULL AND published_at IS NULL
    AND created_at BETWEEN now() - interval '1 minute' AND now() + interval '1 minute'
    AND NOT EXISTS (SELECT 1 FROM unnest(photos) p WHERE p NOT LIKE 'appraise/%')
  );

DROP POLICY IF EXISTS "Admins read appraisals" ON public.appraisals;
CREATE POLICY "Admins read appraisals"
  ON public.appraisals FOR SELECT
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

DROP POLICY IF EXISTS "Admins update appraisals" ON public.appraisals;
CREATE POLICY "Admins update appraisals"
  ON public.appraisals FOR UPDATE
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

DROP POLICY IF EXISTS "Admins delete appraisals" ON public.appraisals;
CREATE POLICY "Admins delete appraisals"
  ON public.appraisals FOR DELETE
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

-- What the public sees: published appraisals only, without the email or the private photos.
CREATE OR REPLACE FUNCTION public.published_appraisals()
RETURNS TABLE (
  id uuid,
  card text,
  display_name text,
  value_min numeric,
  value_max numeric,
  verdict text,
  note text,
  public_photo text,
  published_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT a.id, a.card, a.display_name, a.value_min, a.value_max, a.verdict, a.note,
         a.public_photo, a.published_at
  FROM public.appraisals a
  WHERE a.status = 'published'
  ORDER BY a.published_at DESC
  LIMIT 30;
$$;

REVOKE ALL ON FUNCTION public.published_appraisals() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.published_appraisals() TO anon, authenticated;

-- Public bucket for photos the admin has approved (appraisals now, pull of the week next).
-- Anyone can read through the public URL; only admins write and delete.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('community-photos', 'community-photos', true, 5242880, ARRAY['image/webp', 'image/jpeg', 'image/png'])
ON CONFLICT (id) DO UPDATE
  SET public = true,
      file_size_limit = EXCLUDED.file_size_limit,
      allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Admins upload community photos" ON storage.objects;
CREATE POLICY "Admins upload community photos"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'community-photos' AND has_role(auth.uid(), 'admin'::app_role));

DROP POLICY IF EXISTS "Admins read community photos" ON storage.objects;
CREATE POLICY "Admins read community photos"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (bucket_id = 'community-photos' AND has_role(auth.uid(), 'admin'::app_role));

DROP POLICY IF EXISTS "Admins delete community photos" ON storage.objects;
CREATE POLICY "Admins delete community photos"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'community-photos' AND has_role(auth.uid(), 'admin'::app_role));
