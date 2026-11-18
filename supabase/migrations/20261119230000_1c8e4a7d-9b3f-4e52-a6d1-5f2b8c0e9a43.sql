-- Pedido 20, item 4: cards still in 'rejected' (from before rejecting deleted them) get the same
-- treatment as a new rejection: a notice for the owner, the row deleted, and their photo paths
-- listed in collection_orphan_photos for the admin to delete from storage (the database can't
-- delete files). At the time of writing there were none. The 3-month clean-up goes: nothing stays
-- rejected any more.

INSERT INTO public.collection_rejections (user_id, card_name, note, created_at)
SELECT c.user_id, left(btrim(c.name), 120), nullif(left(btrim(coalesce(c.review_note, '')), 200), ''),
       coalesce(c.reviewed_at, now())
FROM public.collection_cards c
WHERE c.status = 'rejected';

INSERT INTO public.collection_orphan_photos (bucket, path)
SELECT x.bucket, x.path
FROM public.collection_cards c
CROSS JOIN LATERAL (VALUES
  ('collection-photos', CASE WHEN c.photos_deleted_at IS NULL THEN c.front_path END),
  ('collection-photos', CASE WHEN c.photos_deleted_at IS NULL THEN c.back_path END),
  ('collection-public', c.public_front),
  ('collection-public', c.public_back)
) AS x (bucket, path)
WHERE c.status = 'rejected' AND x.path IS NOT NULL
ON CONFLICT (bucket, path) DO NOTHING;

DELETE FROM public.collection_cards WHERE status = 'rejected';

DROP FUNCTION IF EXISTS public.mark_collection_photos_deleted(uuid);
