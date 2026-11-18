-- Pedido 17: 12-month retention, done by hand from the admin.
--   Appraisals: deleted 12 months after they were sent — except published ones, which stay up
--   with their email deleted (set to NULL). A new appraisal still needs an email.
--   Pull entries: deleted 12 months after the end of their vote week (nothing to change here).
ALTER TABLE public.appraisals ALTER COLUMN email DROP NOT NULL;

DROP POLICY IF EXISTS "Anyone can send appraisals" ON public.appraisals;
CREATE POLICY "Anyone can send appraisals"
  ON public.appraisals FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    status = 'pending'
    AND email IS NOT NULL
    AND cardinality(photos) >= 1
    AND value_min IS NULL AND value_max IS NULL AND verdict IS NULL AND note IS NULL
    AND public_photo IS NULL AND published_at IS NULL
    AND main_photo IS NULL AND photos_deleted_at IS NULL
    AND created_at BETWEEN now() - interval '1 minute' AND now() + interval '1 minute'
    AND NOT EXISTS (SELECT 1 FROM unnest(photos) p WHERE p NOT LIKE 'appraise/%')
  );
