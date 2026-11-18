-- Pedido 20, last step: rejecting deletes the card, so a card can no longer be 'rejected'.
-- (Run after 20261119230000, which turned any rejected card into a notice.)
ALTER TABLE public.collection_cards DROP CONSTRAINT IF EXISTS collection_cards_status_check;
ALTER TABLE public.collection_cards ADD CONSTRAINT collection_cards_status_check
  CHECK (status IN ('private', 'pending', 'approved'));
