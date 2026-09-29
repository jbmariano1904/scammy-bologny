-- Phase 6: reviews live in the existing public.testimonials table, not a second `reviews` table.
-- The only field the reviews spec had that testimonials lacked is the free-text date label shown
-- next to a review ("shown_at"); everything else already maps:
--   stars -> rating, body -> content, author -> author_name, published -> is_visible, sort_order.
alter table public.testimonials add column if not exists shown_at text;

-- The spec's default author for a manually entered Vinted review.
alter table public.testimonials alter column author_name set default 'verified buyer';
