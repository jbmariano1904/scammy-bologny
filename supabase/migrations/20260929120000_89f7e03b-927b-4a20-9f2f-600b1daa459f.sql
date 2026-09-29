-- Mensagens do formulário de /contact. Até aqui o formulário mostrava "Message sent" sem gravar
-- nada; as mensagens passam a ficar aqui e a ser lidas no separador "Messages" do admin.
--
-- Os limites de tamanho repetem os de CONTACT_LIMITS em src/lib/contactMessages.ts: o cliente
-- valida para dar erro legível, a base de dados valida porque o cliente pode ser contornado.
CREATE TABLE public.contact_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  email text NOT NULL,
  subject text NOT NULL,
  message text NOT NULL,
  read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT contact_messages_name_len CHECK (char_length(btrim(name)) BETWEEN 1 AND 100),
  CONSTRAINT contact_messages_email_len CHECK (char_length(email) BETWEEN 3 AND 254),
  CONSTRAINT contact_messages_email_format CHECK (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  CONSTRAINT contact_messages_subject_len CHECK (char_length(btrim(subject)) BETWEEN 1 AND 100),
  CONSTRAINT contact_messages_message_len CHECK (char_length(btrim(message)) BETWEEN 1 AND 5000)
);

CREATE INDEX idx_contact_messages_created_at ON public.contact_messages(created_at DESC);
CREATE INDEX idx_contact_messages_unread ON public.contact_messages(read) WHERE read = false;

ALTER TABLE public.contact_messages ENABLE ROW LEVEL SECURITY;

-- Qualquer visitante pode enviar, mas não pode entregar uma mensagem já marcada como lida
-- (ficaria escondida do indicador de por ler) nem com data antiga ou futura.
CREATE POLICY "Anyone can send contact messages"
  ON public.contact_messages FOR INSERT
  TO anon, authenticated
  WITH CHECK (read = false AND created_at BETWEEN now() - interval '1 minute' AND now() + interval '1 minute');

CREATE POLICY "Admins can read contact messages"
  ON public.contact_messages FOR SELECT
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can update contact messages"
  ON public.contact_messages FOR UPDATE
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can delete contact messages"
  ON public.contact_messages FOR DELETE
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));
