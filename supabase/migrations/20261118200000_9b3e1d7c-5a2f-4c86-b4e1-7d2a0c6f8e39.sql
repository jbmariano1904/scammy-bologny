-- Pedido 16, item 2: the handle rules, enforced by the database as well as the form
-- (src/lib/handle.ts keeps the same lists). No handle that passes for the shop, and a short
-- list of words we won't print on a collector card — only ones that don't hide inside ordinary
-- words ("cona" is in Barcelona, "puta" in reputation, "rape" in grape).
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_handle_allowed;
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_handle_allowed CHECK (
    handle !~* '(scammy|admin|official)'
    AND handle !~* '(fuck|shit|cunt|nigg|fagg|nazi|hitler|porn|whore|slut|caralho|merda|foda)'
  );
