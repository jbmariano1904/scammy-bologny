-- Create public bucket for card images
INSERT INTO storage.buckets (id, name, public)
VALUES ('card-images', 'card-images', true)
ON CONFLICT (id) DO NOTHING;

-- Public read
CREATE POLICY "Card images are publicly accessible"
ON storage.objects
FOR SELECT
USING (bucket_id = 'card-images');

-- Admin upload
CREATE POLICY "Admins can upload card images"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'card-images'
  AND public.has_role(auth.uid(), 'admin'::public.app_role)
);

-- Admin update
CREATE POLICY "Admins can update card images"
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  bucket_id = 'card-images'
  AND public.has_role(auth.uid(), 'admin'::public.app_role)
);

-- Admin delete
CREATE POLICY "Admins can delete card images"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'card-images'
  AND public.has_role(auth.uid(), 'admin'::public.app_role)
);