-- Pedido 17: photo retention, 3 months, like "Sell to us". The clean-up is done by hand from the
-- admin; this migration only lets a row outlive its photos.
--   appraisals: main_photo = the private photo chosen as main when publishing (kept while the
--   appraisal is published; the others go at 3 months). photos may end up empty.
--   pull_entries: photo may end up null; an approved entry may outlive its public photo.
--   photos_deleted_at records when the clean-up ran.

ALTER TABLE public.appraisals ADD COLUMN IF NOT EXISTS main_photo text;
ALTER TABLE public.appraisals ADD COLUMN IF NOT EXISTS photos_deleted_at timestamptz;
ALTER TABLE public.appraisals DROP CONSTRAINT IF EXISTS appraisals_photos_len;
ALTER TABLE public.appraisals ADD CONSTRAINT appraisals_photos_len CHECK (cardinality(photos) <= 4);

-- A new appraisal still needs 1 to 4 photos, and none of the admin's fields.
DROP POLICY IF EXISTS "Anyone can send appraisals" ON public.appraisals;
CREATE POLICY "Anyone can send appraisals"
  ON public.appraisals FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    status = 'pending'
    AND cardinality(photos) >= 1
    AND value_min IS NULL AND value_max IS NULL AND verdict IS NULL AND note IS NULL
    AND public_photo IS NULL AND published_at IS NULL
    AND main_photo IS NULL AND photos_deleted_at IS NULL
    AND created_at BETWEEN now() - interval '1 minute' AND now() + interval '1 minute'
    AND NOT EXISTS (SELECT 1 FROM unnest(photos) p WHERE p NOT LIKE 'appraise/%')
  );

ALTER TABLE public.pull_entries ALTER COLUMN photo DROP NOT NULL;
ALTER TABLE public.pull_entries ADD COLUMN IF NOT EXISTS photos_deleted_at timestamptz;
ALTER TABLE public.pull_entries DROP CONSTRAINT IF EXISTS pull_entries_approved_complete;
ALTER TABLE public.pull_entries ADD CONSTRAINT pull_entries_approved_complete CHECK (
  status <> 'approved'
  OR (approved_at IS NOT NULL AND (public_photo IS NOT NULL OR photos_deleted_at IS NOT NULL))
);

DROP POLICY IF EXISTS "Anyone can enter the pull of the week" ON public.pull_entries;
CREATE POLICY "Anyone can enter the pull of the week"
  ON public.pull_entries FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    status = 'pending'
    AND public_photo IS NULL AND approved_at IS NULL AND photos_deleted_at IS NULL
    AND week = public.pull_current_week()
    AND photo LIKE 'pull/%'
    AND created_at BETWEEN now() - interval '1 minute' AND now() + interval '1 minute'
  );
