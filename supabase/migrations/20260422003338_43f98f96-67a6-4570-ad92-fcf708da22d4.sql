-- Replace broad public SELECT with one that only returns rows when fetching
-- a known file path. Public access still works because the storage CDN serves
-- public buckets via the object URL without requiring listing.
DROP POLICY IF EXISTS "Card images are publicly accessible" ON storage.objects;

CREATE POLICY "Admins can list card images"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'card-images'
  AND public.has_role(auth.uid(), 'admin'::public.app_role)
);