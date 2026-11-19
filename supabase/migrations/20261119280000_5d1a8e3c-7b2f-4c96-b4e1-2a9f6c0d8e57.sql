-- Pedido 24, item 1: a 3D model (.glb) of each card for "View on your desk" (AR), made in the
-- admin's browser with three's GLTFExporter.
--   card-models/<card_id>.glb — public (the phone's AR viewer fetches it), admins only write.
--   cards.model_url           — its public URL (https only), with a ?v= so a new one isn't cached.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('card-models', 'card-models', true, 5242880, ARRAY['model/gltf-binary'])
ON CONFLICT (id) DO UPDATE
  SET public = true, file_size_limit = 5242880, allowed_mime_types = ARRAY['model/gltf-binary'];

DROP POLICY IF EXISTS "Admins can upload card models" ON storage.objects;
CREATE POLICY "Admins can upload card models" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'card-models' AND public.has_role(auth.uid(), 'admin'::public.app_role));
DROP POLICY IF EXISTS "Admins can update card models" ON storage.objects;
CREATE POLICY "Admins can update card models" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'card-models' AND public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (bucket_id = 'card-models' AND public.has_role(auth.uid(), 'admin'::public.app_role));
-- Upsert (overwriting <card_id>.glb) needs to see the existing object.
DROP POLICY IF EXISTS "Admins can list card models" ON storage.objects;
CREATE POLICY "Admins can list card models" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'card-models' AND public.has_role(auth.uid(), 'admin'::public.app_role));
DROP POLICY IF EXISTS "Admins can delete card models" ON storage.objects;
CREATE POLICY "Admins can delete card models" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'card-models' AND public.has_role(auth.uid(), 'admin'::public.app_role));

ALTER TABLE public.cards ADD COLUMN IF NOT EXISTS model_url text;
ALTER TABLE public.cards DROP CONSTRAINT IF EXISTS cards_model_url_https;
ALTER TABLE public.cards ADD CONSTRAINT cards_model_url_https
  CHECK (model_url IS NULL OR model_url ~ '^https://');
