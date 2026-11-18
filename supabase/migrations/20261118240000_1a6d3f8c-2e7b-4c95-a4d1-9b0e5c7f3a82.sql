-- Pedido 16, item 7: "Packed on camera". Each purchase can have the video of its packing, in a
-- private bucket. Only admins upload, read and delete; a buyer can read the video of their own
-- purchase (through short-lived signed links) and nothing else. Nobody else sees it — not even
-- the public certificate page. MP4 or MOV, 30 MB at most.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('packing-videos', 'packing-videos', false, 31457280, ARRAY['video/mp4', 'video/quicktime'])
ON CONFLICT (id) DO UPDATE
  SET public = false,
      file_size_limit = EXCLUDED.file_size_limit,
      allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Admins upload packing videos" ON storage.objects;
CREATE POLICY "Admins upload packing videos"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'packing-videos' AND has_role(auth.uid(), 'admin'::app_role));

DROP POLICY IF EXISTS "Admins read packing videos" ON storage.objects;
CREATE POLICY "Admins read packing videos"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (bucket_id = 'packing-videos' AND has_role(auth.uid(), 'admin'::app_role));

DROP POLICY IF EXISTS "Admins delete packing videos" ON storage.objects;
CREATE POLICY "Admins delete packing videos"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'packing-videos' AND has_role(auth.uid(), 'admin'::app_role));

DROP POLICY IF EXISTS "Buyers read their own packing video" ON storage.objects;
CREATE POLICY "Buyers read their own packing video"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'packing-videos'
    AND EXISTS (
      SELECT 1 FROM public.purchases p
      WHERE p.packing_video_path = storage.objects.name AND p.user_id = auth.uid()
    )
  );

-- For the admin's space check: every packing video and its size. Admins only.
CREATE OR REPLACE FUNCTION public.packing_video_usage()
RETURNS TABLE (path text, bytes bigint)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Admins only.';
  END IF;
  RETURN QUERY
    SELECT o.name::text, coalesce((o.metadata->>'size')::bigint, 0)
    FROM storage.objects o
    WHERE o.bucket_id = 'packing-videos';
END;
$$;

REVOKE ALL ON FUNCTION public.packing_video_usage() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.packing_video_usage() TO authenticated;
