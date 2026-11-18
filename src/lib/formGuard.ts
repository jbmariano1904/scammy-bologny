/**
 * Light abuse protection for the public forms (contact, requests, alerts): a hidden honeypot
 * field (see <Honeypot />) and a minimum gap between two sends from the same browser. Neither
 * stops a determined script — the database limits do the rest — but they keep out naive bots
 * and double clicks.
 */
const KEY = "scammy:last-sent";
export const MIN_GAP_MS = 30_000;

/** Seconds to wait before this browser may send another form, or 0. */
export function secondsUntilCanSend(now = Date.now()): number {
  let last = 0;
  try {
    last = Number(localStorage.getItem(KEY)) || 0;
  } catch {
    return 0; // storage blocked: don't hold the visitor back
  }
  return Math.max(0, Math.ceil((last + MIN_GAP_MS - now) / 1000));
}

export function markSent(now = Date.now()) {
  try {
    localStorage.setItem(KEY, String(now));
  } catch {
    // storage blocked: nothing to remember
  }
}

/** The error to show when a form is sent too soon after the previous one, or null. */
export function tooSoonMessage(): string | null {
  const s = secondsUntilCanSend();
  return s > 0 ? `Easy — give it ${s} second${s === 1 ? "" : "s"} before sending again.` : null;
}

/** Name of the honeypot field. Humans never see it; a filled one means a bot. */
export const HONEYPOT_FIELD = "website";
