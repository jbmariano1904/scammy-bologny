-- Pedido 17, item 2: "Pull of the week". Visitors send one photo of their best pull (into the
-- private sell-photos bucket, pull/ folder), the card's name, a name or handle and their consent.
-- The admin approves up to 8 per week; on approval the photo is copied to community-photos and
-- the entry joins the current week's vote. Weeks run Monday to Sunday 23:59, Lisbon time.
-- Votes: one per browser per week — a random id kept in the browser, unique (week, voter) here.
-- No IP addresses. Votes and totals only go through the functions below.

CREATE OR REPLACE FUNCTION public.pull_current_week()
RETURNS date
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT date_trunc('week', now() AT TIME ZONE 'Europe/Lisbon')::date;
$$;

CREATE TABLE IF NOT EXISTS public.pull_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  week date NOT NULL DEFAULT public.pull_current_week(),
  card text NOT NULL,
  display_name text NOT NULL,
  photo text NOT NULL,
  public_photo text,
  consent boolean NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  approved_at timestamptz,
  CONSTRAINT pull_entries_card_len CHECK (char_length(btrim(card)) BETWEEN 1 AND 200),
  CONSTRAINT pull_entries_name_len CHECK (char_length(btrim(display_name)) BETWEEN 1 AND 40),
  CONSTRAINT pull_entries_consent CHECK (consent),
  CONSTRAINT pull_entries_status_check CHECK (status IN ('pending', 'approved', 'rejected')),
  CONSTRAINT pull_entries_approved_complete CHECK (
    status <> 'approved' OR (public_photo IS NOT NULL AND approved_at IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_pull_entries_week ON public.pull_entries (week, status);

ALTER TABLE public.pull_entries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can enter the pull of the week" ON public.pull_entries;
CREATE POLICY "Anyone can enter the pull of the week"
  ON public.pull_entries FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    status = 'pending'
    AND public_photo IS NULL AND approved_at IS NULL
    AND week = public.pull_current_week()
    AND photo LIKE 'pull/%'
    AND created_at BETWEEN now() - interval '1 minute' AND now() + interval '1 minute'
  );

DROP POLICY IF EXISTS "Admins read pull entries" ON public.pull_entries;
CREATE POLICY "Admins read pull entries" ON public.pull_entries FOR SELECT TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));
DROP POLICY IF EXISTS "Admins update pull entries" ON public.pull_entries;
CREATE POLICY "Admins update pull entries" ON public.pull_entries FOR UPDATE TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
DROP POLICY IF EXISTS "Admins delete pull entries" ON public.pull_entries;
CREATE POLICY "Admins delete pull entries" ON public.pull_entries FOR DELETE TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

-- Approving puts the entry in this week's vote, and a week takes 8 at most.
CREATE OR REPLACE FUNCTION public.pull_entry_on_approve()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.status = 'approved' AND (TG_OP = 'INSERT' OR OLD.status <> 'approved') THEN
    NEW.week := public.pull_current_week();
    IF (SELECT count(*) FROM public.pull_entries
        WHERE week = NEW.week AND status = 'approved' AND id <> NEW.id) >= 8 THEN
      RAISE EXCEPTION 'This week already has 8 approved pulls.' USING ERRCODE = 'check_violation';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS pull_entry_on_approve ON public.pull_entries;
CREATE TRIGGER pull_entry_on_approve
  BEFORE INSERT OR UPDATE OF status ON public.pull_entries
  FOR EACH ROW EXECUTE FUNCTION public.pull_entry_on_approve();

CREATE TABLE IF NOT EXISTS public.pull_votes (
  week date NOT NULL,
  voter uuid NOT NULL,
  entry_id uuid NOT NULL REFERENCES public.pull_entries (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (week, voter)
);

CREATE INDEX IF NOT EXISTS idx_pull_votes_entry ON public.pull_votes (entry_id);

-- No policies for visitors: votes go in through cast_pull_vote() only.
ALTER TABLE public.pull_votes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins read pull votes" ON public.pull_votes;
CREATE POLICY "Admins read pull votes" ON public.pull_votes FOR SELECT TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE TABLE IF NOT EXISTS public.pull_winners (
  week date PRIMARY KEY,
  entry_id uuid NOT NULL REFERENCES public.pull_entries (id) ON DELETE CASCADE,
  votes integer NOT NULL,
  decided_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.pull_winners ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins read pull winners" ON public.pull_winners;
CREATE POLICY "Admins read pull winners" ON public.pull_winners FOR SELECT TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

-- This week's approved entries, without the private photo.
CREATE OR REPLACE FUNCTION public.pull_week_entries()
RETURNS TABLE (id uuid, card text, display_name text, public_photo text, week date)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT e.id, e.card, e.display_name, e.public_photo, e.week
  FROM public.pull_entries e
  WHERE e.status = 'approved' AND e.week = public.pull_current_week()
  ORDER BY e.approved_at;
$$;

-- Counts only: how many votes each of this week's entries has.
CREATE OR REPLACE FUNCTION public.pull_vote_totals()
RETURNS TABLE (entry_id uuid, votes bigint)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT e.id, count(v.voter)
  FROM public.pull_entries e
  LEFT JOIN public.pull_votes v ON v.entry_id = e.id AND v.week = e.week
  WHERE e.status = 'approved' AND e.week = public.pull_current_week()
  GROUP BY e.id;
$$;

-- One vote per voter id per week, for an approved entry of this week. True when counted, false
-- when this voter had already voted this week.
CREATE OR REPLACE FUNCTION public.cast_pull_vote(p_entry uuid, p_voter uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  w date := public.pull_current_week();
BEGIN
  IF p_voter IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.pull_entries
    WHERE id = p_entry AND status = 'approved' AND week = w
  ) THEN
    RAISE EXCEPTION 'That pull isn''t in this week''s vote.' USING ERRCODE = 'check_violation';
  END IF;
  INSERT INTO public.pull_votes (week, voter, entry_id) VALUES (w, p_voter, p_entry)
  ON CONFLICT (week, voter) DO NOTHING;
  RETURN FOUND;
END;
$$;

-- Last week's winner, shown on the homepage this week. Worked out (and stored) the first time
-- it's asked for after the week closes: most votes, at least one; a tie goes to the entry
-- approved first. Nothing when last week had no votes.
CREATE OR REPLACE FUNCTION public.pull_of_the_week()
RETURNS TABLE (entry_id uuid, card text, display_name text, public_photo text, votes integer, week date)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
#variable_conflict use_column
DECLARE
  last_week date := public.pull_current_week() - 7;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.pull_winners w WHERE w.week = last_week) THEN
    INSERT INTO public.pull_winners (week, entry_id, votes)
    SELECT last_week, e.id, count(v.voter)::int
    FROM public.pull_entries e
    JOIN public.pull_votes v ON v.entry_id = e.id AND v.week = last_week
    WHERE e.status = 'approved' AND e.week = last_week
    GROUP BY e.id, e.approved_at
    ORDER BY count(v.voter) DESC, e.approved_at
    LIMIT 1
    ON CONFLICT (week) DO NOTHING;
  END IF;
  RETURN QUERY
    SELECT w.entry_id, e.card, e.display_name, e.public_photo, w.votes, w.week
    FROM public.pull_winners w
    JOIN public.pull_entries e ON e.id = w.entry_id
    WHERE w.week = last_week AND e.status = 'approved';
END;
$$;

REVOKE ALL ON FUNCTION public.pull_week_entries() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.pull_vote_totals() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.cast_pull_vote(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.pull_of_the_week() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pull_week_entries() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pull_vote_totals() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cast_pull_vote(uuid, uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pull_of_the_week() TO anon, authenticated;
