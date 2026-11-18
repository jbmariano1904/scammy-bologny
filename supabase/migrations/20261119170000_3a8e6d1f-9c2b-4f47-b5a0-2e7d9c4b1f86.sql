-- Pedido 18 (diagnosis): the wallet function no longer needs the service role key. The request
-- log is written through this function instead: it records a request for the signed-in customer
-- and says whether it's within the limit (20 an hour). It also clears entries older than a day,
-- for everyone. The table itself stays closed to the browser.
CREATE OR REPLACE FUNCTION public.wallet_note_request(p_kind text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  n int;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Sign in first.' USING ERRCODE = 'insufficient_privilege';
  END IF;
  DELETE FROM public.wallet_pass_requests WHERE created_at < now() - interval '1 day';
  SELECT count(*) INTO n FROM public.wallet_pass_requests
  WHERE user_id = auth.uid() AND created_at > now() - interval '1 hour';
  IF n >= 20 THEN
    RETURN false;
  END IF;
  INSERT INTO public.wallet_pass_requests (user_id, kind) VALUES (auth.uid(), p_kind);
  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.wallet_note_request(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.wallet_note_request(text) TO authenticated;
