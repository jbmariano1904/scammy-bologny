-- 1. Add status + sold_at to cards
ALTER TABLE public.cards
  ADD COLUMN status text NOT NULL DEFAULT 'available',
  ADD COLUMN sold_at timestamptz;

ALTER TABLE public.cards
  ADD CONSTRAINT cards_status_check CHECK (status IN ('available','sold','hidden'));

CREATE INDEX idx_cards_status ON public.cards(status);
CREATE INDEX idx_cards_sold_at ON public.cards(sold_at DESC) WHERE status = 'sold';

-- 2. card_views
CREATE TABLE public.card_views (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  card_id uuid NOT NULL REFERENCES public.cards(id) ON DELETE CASCADE,
  referrer text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_card_views_card_id ON public.card_views(card_id);
CREATE INDEX idx_card_views_created_at ON public.card_views(created_at DESC);

ALTER TABLE public.card_views ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can insert views"
  ON public.card_views FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

CREATE POLICY "Admins can read views"
  ON public.card_views FOR SELECT
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

-- 3. card_clicks
CREATE TABLE public.card_clicks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  card_id uuid NOT NULL REFERENCES public.cards(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_card_clicks_card_id ON public.card_clicks(card_id);
CREATE INDEX idx_card_clicks_created_at ON public.card_clicks(created_at DESC);

ALTER TABLE public.card_clicks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can insert clicks"
  ON public.card_clicks FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

CREATE POLICY "Admins can read clicks"
  ON public.card_clicks FOR SELECT
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

-- 4. testimonials
CREATE TABLE public.testimonials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_name text NOT NULL,
  content text NOT NULL,
  rating integer NOT NULL DEFAULT 5,
  image_url text,
  is_visible boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT testimonials_rating_check CHECK (rating BETWEEN 1 AND 5)
);

CREATE INDEX idx_testimonials_visible ON public.testimonials(is_visible, sort_order);

ALTER TABLE public.testimonials ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Visible testimonials are public"
  ON public.testimonials FOR SELECT
  TO anon, authenticated
  USING (is_visible = true OR has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can insert testimonials"
  ON public.testimonials FOR INSERT
  TO authenticated
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can update testimonials"
  ON public.testimonials FOR UPDATE
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can delete testimonials"
  ON public.testimonials FOR DELETE
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER update_testimonials_updated_at
  BEFORE UPDATE ON public.testimonials
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 5. testimonials storage bucket
INSERT INTO storage.buckets (id, name, public)
VALUES ('testimonials', 'testimonials', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Testimonial images are publicly readable"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'testimonials');

CREATE POLICY "Admins can upload testimonial images"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'testimonials' AND has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can update testimonial images"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'testimonials' AND has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can delete testimonial images"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'testimonials' AND has_role(auth.uid(), 'admin'::app_role));