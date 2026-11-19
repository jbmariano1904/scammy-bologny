-- Pedido 23 (ajuste): the Wallet image is now 1032 x 812, Google's size for a generic pass's
-- hero image. As a PNG of a card photo that's 1–1.5 MB, so the 2 MB cap is too tight.
UPDATE storage.buckets SET file_size_limit = 5242880 WHERE id = 'wallet-images';
