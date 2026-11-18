-- Pedido 21, item 1: images for the box-opening animation on a box's page. All optional; without
-- them the box looks exactly as before. Same access rules as the rest of cards.
--   box_lid_image   — the lid (wide and low, about 4 : 1.1)
--   box_front_image — the front of the box, i.e. the body (about 4 : 2.6)
--   box_pack_image  — one pack, used for every pack that comes out (2 : 3)
ALTER TABLE public.cards ADD COLUMN IF NOT EXISTS box_lid_image text;
ALTER TABLE public.cards ADD COLUMN IF NOT EXISTS box_front_image text;
ALTER TABLE public.cards ADD COLUMN IF NOT EXISTS box_pack_image text;

ALTER TABLE public.cards DROP CONSTRAINT IF EXISTS cards_box_images_url;
ALTER TABLE public.cards ADD CONSTRAINT cards_box_images_url CHECK (
  (box_lid_image IS NULL OR box_lid_image ~ '^https://')
  AND (box_front_image IS NULL OR box_front_image ~ '^https://')
  AND (box_pack_image IS NULL OR box_pack_image ~ '^https://')
);
