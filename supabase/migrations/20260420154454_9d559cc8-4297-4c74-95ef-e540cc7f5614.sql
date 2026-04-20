-- App role enum
CREATE TYPE public.app_role AS ENUM ('admin', 'user');

-- User roles table
CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  role app_role NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- Security definer role check
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  )
$$;

CREATE POLICY "Users can view their own roles"
ON public.user_roles FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Admins can view all roles"
ON public.user_roles FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can insert roles"
ON public.user_roles FOR INSERT
TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete roles"
ON public.user_roles FOR DELETE
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- Cards table
CREATE TABLE public.cards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  player TEXT NOT NULL,
  team TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('benfica', 'football', 'tcg')),
  subcategory TEXT NOT NULL,
  rarity TEXT NOT NULL,
  condition TEXT NOT NULL,
  price NUMERIC(10,2) NOT NULL DEFAULT 0,
  image_url TEXT NOT NULL,
  vinted_url TEXT,
  description TEXT NOT NULL DEFAULT '',
  featured BOOLEAN NOT NULL DEFAULT false,
  is_new BOOLEAN NOT NULL DEFAULT false,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.cards ENABLE ROW LEVEL SECURITY;

-- Anyone can view cards (public catalog)
CREATE POLICY "Cards are viewable by everyone"
ON public.cards FOR SELECT
USING (true);

-- Only admins can write
CREATE POLICY "Admins can insert cards"
ON public.cards FOR INSERT
TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update cards"
ON public.cards FOR UPDATE
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete cards"
ON public.cards FOR DELETE
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- Updated-at trigger
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER update_cards_updated_at
BEFORE UPDATE ON public.cards
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Auto-grant admin to the FIRST user that signs up so the owner has access
CREATE OR REPLACE FUNCTION public.grant_first_user_admin()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.user_roles WHERE role = 'admin') THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'admin');
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created_grant_admin
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.grant_first_user_admin();

-- Seed cards
INSERT INTO public.cards (slug, title, player, team, category, subcategory, rarity, condition, price, image_url, vinted_url, description, featured, is_new, sort_order) VALUES
('benfica-legend-refractor', 'Benfica Legend — Gold Refractor', 'Eusébio Tribute', 'SL Benfica', 'benfica', 'Legends', 'Numbered', 'Mint', 249, '/src/assets/card-benfica-2.jpg', 'https://www.vinted.pt/member/scammycollectors', 'A tribute to the king of the Estádio da Luz. Gold prizm refractor with chrome border. Numbered 12/25.', true, false, 1),
('benfica-current-squad-prizm', 'Benfica First Team — Prizm Holo', 'Current Squad', 'SL Benfica', 'benfica', 'Current Squad', 'Holo', 'Mint', 89, '/src/assets/card-benfica-1.jpg', 'https://www.vinted.pt/member/scammycollectors', 'Holographic refractor of the current Benfica first team. Pulled fresh from the box.', true, true, 2),
('benfica-rookie-auto', 'Benfica Academy Rookie — Auto', 'Rookie Auto', 'SL Benfica', 'benfica', 'Rookies', 'Auto', 'Mint', 179, '/src/assets/card-benfica-3.jpg', 'https://www.vinted.pt/member/scammycollectors', 'On-card autograph from a rising Seixal academy talent. Numbered #31.', true, false, 3),
('world-football-superstar-prizm', 'World Football Superstar — Prizm', 'International Star', 'Champions League', 'football', 'International', 'Holo', 'Near Mint', 129, '/src/assets/card-football-1.jpg', 'https://www.vinted.pt/member/scammycollectors', 'Holographic prizm card of a global superstar. Perfect centering and corners.', false, true, 4),
('premier-league-gold', 'Premier League Icon — Gold', 'PL Icon', 'Premier League', 'football', 'Premier League', 'Numbered', 'Mint', 199, '/src/assets/card-football-2.jpg', 'https://www.vinted.pt/member/scammycollectors', 'Gold parallel of a Premier League icon. Limited print run.', false, false, 5),
('pokemon-rainbow-dragon', 'Rainbow Charizard — Hyper Rare', 'Pokémon TCG', 'Pokémon', 'tcg', 'Pokémon', 'Holo', 'Mint', 349, '/src/assets/card-tcg-1.jpg', 'https://www.vinted.pt/member/scammycollectors', 'Hyper rare rainbow holographic Charizard. Sealed pack pull, perfect centering.', true, false, 6),
('lorcana-enchanted-sorceress', 'Enchanted Sorceress — Lorcana', 'Disney Lorcana', 'Lorcana', 'tcg', 'Lorcana', 'Holo', 'Mint', 189, '/src/assets/card-tcg-lorcana.jpg', 'https://www.vinted.pt/member/scammycollectors', 'Enchanted-rarity Lorcana card with shimmering foil and ornate border. Pack-fresh.', false, true, 7),
('pokemon-gold-secret', 'Gold Secret Rare — Pokémon', 'Pokémon TCG', 'Pokémon', 'tcg', 'Pokémon', 'Numbered', 'Mint', 219, '/src/assets/card-tcg-2.jpg', 'https://www.vinted.pt/member/scammycollectors', 'Gold etched secret rare from a modern Pokémon set. Limited print run.', false, false, 8);
