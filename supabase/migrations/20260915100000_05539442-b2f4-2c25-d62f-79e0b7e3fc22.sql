-- Guaranteed minimum value for mystery packs: adding up the market value of the pieces in a
-- pack, the buyer never receives less than this. Nullable on purpose — when it's empty the
-- block simply doesn't render, rather than showing an invented floor.
alter table public.cards add column guaranteed_value numeric;
