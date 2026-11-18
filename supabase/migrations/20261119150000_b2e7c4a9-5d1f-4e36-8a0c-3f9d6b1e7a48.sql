-- Pedido 18, item 1: Google Wallet. A log of "Save to Google Wallet" links handed out, only to
-- cap how many each customer can ask for (the server function allows 20 an hour). No browser
-- access at all: RLS on with no policies; only the server (service role) reads and writes.
-- Rows older than a day are useless and the server deletes them as it goes.
CREATE TABLE IF NOT EXISTS public.wallet_pass_requests (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  kind text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT wallet_pass_requests_kind CHECK (kind IN ('collector', 'card'))
);

CREATE INDEX IF NOT EXISTS idx_wallet_pass_requests_user ON public.wallet_pass_requests (user_id, created_at DESC);

ALTER TABLE public.wallet_pass_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.wallet_pass_requests FROM anon, authenticated;
