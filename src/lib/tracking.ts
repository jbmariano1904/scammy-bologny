import { supabase } from "@/integrations/supabase/client";

/** Fire-and-forget analytics. Never throws — analytics must not break UX. */
export function trackCardView(cardId: string) {
  if (typeof window === "undefined") return;
  // Only the domain of the page the visitor came from (e.g. "www.google.com"), never the full
  // URL: paths and query strings can carry things that identify a person.
  let referrer: string | null = null;
  try {
    referrer = document.referrer ? new URL(document.referrer).hostname || null : null;
  } catch {
    referrer = null;
  }
  void supabase
    .from("card_views")
    .insert({ card_id: cardId, referrer })
    .then(
      () => {},
      () => {},
    );
}

export function trackVintedClick(cardId: string) {
  if (typeof window === "undefined") return;
  void supabase
    .from("card_clicks")
    .insert({ card_id: cardId })
    .then(
      () => {},
      () => {},
    );
}
