-- Pedido 25, passo 7: a picture of each collector's own card on their Google Wallet pass.
--   wallet-images/collector/<user_id>-<version>.png — drawn in the collector's browser. Each person
--   writes, lists and deletes only their own files (checked against auth.uid()); PNG up to 5 MB
--   (the bucket's own limits). Public read, like the card images, so Google can fetch it.
--   profiles.wallet_image_url — its public URL; a CHECK ties it to this bucket and this person's path.
--   profiles.wallet_image_key — what the picture was drawn from, so it's redrawn only on a change.

UPDATE storage.buckets
SET file_size_limit = 5242880, allowed_mime_types = ARRAY['image/png']
WHERE id = 'wallet-images';

DROP POLICY IF EXISTS "Collectors upload their wallet card" ON storage.objects;
CREATE POLICY "Collectors upload their wallet card" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'wallet-images'
    AND name ~ ('^collector/' || auth.uid()::text || '-[0-9]{1,20}\.png$')
  );
DROP POLICY IF EXISTS "Collectors list their wallet card" ON storage.objects;
CREATE POLICY "Collectors list their wallet card" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'wallet-images' AND name LIKE 'collector/' || auth.uid()::text || '-%');
DROP POLICY IF EXISTS "Collectors delete their wallet card" ON storage.objects;
CREATE POLICY "Collectors delete their wallet card" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'wallet-images' AND name LIKE 'collector/' || auth.uid()::text || '-%');

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS wallet_image_url text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS wallet_image_key text;
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_wallet_image_own_path;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_wallet_image_own_path CHECK (
  wallet_image_url IS NULL
  OR wallet_image_url ~ (
    '^https://[a-z0-9]+\.supabase\.co/storage/v1/object/public/wallet-images/collector/'
    || user_id::text || '-[0-9]{1,20}\.png$'
  )
);
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_wallet_image_key_len;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_wallet_image_key_len
  CHECK (wallet_image_key IS NULL OR char_length(wallet_image_key) <= 2000);

GRANT UPDATE (wallet_image_url, wallet_image_key) ON public.profiles TO authenticated;

NOTIFY pgrst, 'reload schema';
