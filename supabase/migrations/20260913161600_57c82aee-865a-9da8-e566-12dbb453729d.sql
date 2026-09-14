-- Phase 5: adaptive color on TCG card pages (04-tcg-cor-adaptativa.html)
alter table cards add column accent_color text;
alter table cards add column accent_mode text not null default 'auto';
alter table cards add column accent_intensity smallint not null default 100;

-- accent_mode: 'auto' (extracted from the card image, cached into accent_color on first read),
-- 'manual' (accent_color is admin-picked), or 'brand' (always Scammy red, ignores accent_color).
