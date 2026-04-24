import { supabase } from "@/integrations/supabase/client";

/** Fire-and-forget analytics. Never throws — analytics must not break UX. */
export function trackCardView(cardId: string) {
  if (typeof window === "undefined") return;
  const referrer = document.referrer || null;
  void supabase.from("card_views").insert({ card_id: cardId, referrer }).then(
    () => {},
    () => {},
  );
}

export function trackVintedClick(cardId: string) {
  if (typeof window === "undefined") return;
  void supabase.from("card_clicks").insert({ card_id: cardId }).then(
    () => {},
    () => {},
  );
}
