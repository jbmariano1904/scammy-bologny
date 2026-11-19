-- Pedido 23, item 1: an image made for Google Wallet, per card. Wallet doesn't take WebP and draws
-- the hero image in a wide strip (about 1032 x 336), so the admin's browser draws a 1032 x 336
-- PNG of the card (front, and the back behind it) and stores it here.
--   wallet-images/<card_id>.png — public (Google fetches it), admins only write.
--   cards.wallet_image_url      — its public URL (https only), with a ?v= so a new one isn't cached.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('wallet-images', 'wallet-images', true, 2097152, ARRAY['image/png'])
ON CONFLICT (id) DO UPDATE
  SET public = true, file_size_limit = 2097152, allowed_mime_types = ARRAY['image/png'];

DROP POLICY IF EXISTS "Admins can upload wallet images" ON storage.objects;
CREATE POLICY "Admins can upload wallet images" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'wallet-images' AND public.has_role(auth.uid(), 'admin'::public.app_role));
DROP POLICY IF EXISTS "Admins can update wallet images" ON storage.objects;
CREATE POLICY "Admins can update wallet images" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'wallet-images' AND public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (bucket_id = 'wallet-images' AND public.has_role(auth.uid(), 'admin'::public.app_role));
-- Upsert (overwriting <card_id>.png) needs to see the existing object.
DROP POLICY IF EXISTS "Admins can list wallet images" ON storage.objects;
CREATE POLICY "Admins can list wallet images" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'wallet-images' AND public.has_role(auth.uid(), 'admin'::public.app_role));
DROP POLICY IF EXISTS "Admins can delete wallet images" ON storage.objects;
CREATE POLICY "Admins can delete wallet images" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'wallet-images' AND public.has_role(auth.uid(), 'admin'::public.app_role));

ALTER TABLE public.cards ADD COLUMN IF NOT EXISTS wallet_image_url text;
ALTER TABLE public.cards DROP CONSTRAINT IF EXISTS cards_wallet_image_url_https;
ALTER TABLE public.cards ADD CONSTRAINT cards_wallet_image_url_https
  CHECK (wallet_image_url IS NULL OR wallet_image_url ~ '^https://');
