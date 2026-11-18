-- Pedido 15, item 4: photos sent with "Sell to us". A private bucket: visitors can upload into
-- it and nothing else — they can't read, list, overwrite or delete. Only admins read (through
-- short-lived signed links) and delete. Images only, 5 MB at most each.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('sell-photos', 'sell-photos', false, 5242880, ARRAY['image/webp', 'image/jpeg', 'image/png'])
ON CONFLICT (id) DO UPDATE
  SET public = false,
      file_size_limit = EXCLUDED.file_size_limit,
      allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Anyone can upload sell photos" ON storage.objects;
CREATE POLICY "Anyone can upload sell photos"
  ON storage.objects FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    bucket_id = 'sell-photos'
    AND lower(storage.extension(name)) IN ('webp', 'jpg', 'jpeg', 'png')
  );

DROP POLICY IF EXISTS "Admins can read sell photos" ON storage.objects;
CREATE POLICY "Admins can read sell photos"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (bucket_id = 'sell-photos' AND has_role(auth.uid(), 'admin'::app_role));

DROP POLICY IF EXISTS "Admins can delete sell photos" ON storage.objects;
CREATE POLICY "Admins can delete sell photos"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'sell-photos' AND has_role(auth.uid(), 'admin'::app_role));
