-- Pedido 15, item 1: one inbox for everything visitors ask for besides plain contact messages —
-- offers, bundles, "find me a card" and "sell to us". Visitors can only insert; only admins
-- read, update and delete. Nothing here sends email.
CREATE TABLE IF NOT EXISTS public.requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL,
  name text NOT NULL,
  email text NOT NULL,
  message text,
  -- What each kind needs on top (offer amount, budget, photo paths…). Small object, never a dump.
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  card_ids uuid[] NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'new',
  read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  -- Same limits as contact_messages (src/lib/contactMessages.ts mirrors them).
  CONSTRAINT requests_kind_check CHECK (kind IN ('offer', 'bundle', 'find', 'sell')),
  CONSTRAINT requests_status_check CHECK (status IN ('new', 'answered', 'closed')),
  CONSTRAINT requests_name_len CHECK (char_length(btrim(name)) BETWEEN 1 AND 100),
  CONSTRAINT requests_email_len CHECK (char_length(email) BETWEEN 3 AND 254),
  CONSTRAINT requests_email_format CHECK (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  CONSTRAINT requests_message_len CHECK (message IS NULL OR char_length(message) <= 5000),
  CONSTRAINT requests_data_check CHECK (jsonb_typeof(data) = 'object' AND octet_length(data::text) <= 8000),
  CONSTRAINT requests_card_ids_len CHECK (cardinality(card_ids) <= 30)
);

CREATE INDEX IF NOT EXISTS idx_requests_created_at ON public.requests (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_requests_unread ON public.requests (read) WHERE read = false;

ALTER TABLE public.requests ENABLE ROW LEVEL SECURITY;

-- Like contact messages: a visitor can't file a request already read, already answered, or
-- with a date in the past or the future.
DROP POLICY IF EXISTS "Anyone can send requests" ON public.requests;
CREATE POLICY "Anyone can send requests"
  ON public.requests FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    read = false
    AND status = 'new'
    AND created_at BETWEEN now() - interval '1 minute' AND now() + interval '1 minute'
  );

DROP POLICY IF EXISTS "Admins can read requests" ON public.requests;
CREATE POLICY "Admins can read requests"
  ON public.requests FOR SELECT
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

DROP POLICY IF EXISTS "Admins can update requests" ON public.requests;
CREATE POLICY "Admins can update requests"
  ON public.requests FOR UPDATE
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

DROP POLICY IF EXISTS "Admins can delete requests" ON public.requests;
CREATE POLICY "Admins can delete requests"
  ON public.requests FOR DELETE
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));
