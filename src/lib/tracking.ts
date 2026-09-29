import { supabase } from "@/integrations/supabase/client";

/**
 * Views and clicks count real visitors only: nothing is recorded from local development
 * (`vite dev`) or from automated browsers (Playwright, Selenium… set navigator.webdriver), so
 * tests can't inflate the stats or the cards' recommendation_score.
 */
function shouldTrack(): boolean {
  return typeof window !== "undefined" && !import.meta.env.DEV && !navigator.webdriver;
}

/** Fire-and-forget analytics. Never throws — analytics must not break UX. */
export function trackCardView(cardId: string) {
  if (!shouldTrack()) return;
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
  if (!shouldTrack()) return;
  void supabase
    .from("card_clicks")
    .insert({ card_id: cardId })
    .then(
      () => {},
      () => {},
    );
}
