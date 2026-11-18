/**
 * Collector handles: 3–22 letters, numbers or `_`. No handles that pass for the shop — unless
 * it's the shop itself (an admin) — and a short list of words nobody gets on a card. The same
 * rules live in the database: the words in a CHECK on public.profiles, the shop names in a
 * trigger that lets admins through (migration 20261119160000). Change both together.
 */
export const HANDLE_RE = /^[A-Za-z0-9_]{3,22}$/;

/** Anything that could pass for the shop itself: customers never get these, taken or not. */
const RESERVED = ["scammy", "admin", "official"];

/**
 * Short on purpose: the obvious ones, in English and Portuguese. Only words that don't hide
 * inside ordinary ones ("cona" is in Barcelona, "puta" in reputation, "rape" in grape).
 */
const BLOCKED = [
  "fuck",
  "shit",
  "cunt",
  "nigg",
  "fagg",
  "nazi",
  "hitler",
  "porn",
  "whore",
  "slut",
  "caralho",
  "merda",
  "foda",
];

export const NAME_MAX = 30;

/** Why a display name can't be used, or null. Empty is fine: the name is optional. */
export function nameProblem(raw: string, isAdmin = false): string | null {
  const n = raw.trim();
  if (!n) return null;
  if (n.length > NAME_MAX) return `${NAME_MAX} characters at most.`;
  if (/\p{Cc}/u.test(n)) return "Just the name, on one line.";
  const lower = n.toLowerCase();
  if (!isAdmin && RESERVED.some((w) => lower.includes(w)))
    return "That one sounds like us. Pick your own.";
  if (BLOCKED.some((w) => lower.includes(w))) return "Not that one. Keep it clean.";
  return null;
}

/** "@Ripper" → "Ripper". */
export const cleanHandle = (raw: string) => raw.trim().replace(/^@+/, "");

/** Why a handle can't be used, or null. `isAdmin`: the shop's own account may use its names. */
export function handleProblem(raw: string, isAdmin = false): string | null {
  const h = cleanHandle(raw);
  if (h.length < 3) return "At least 3 characters.";
  if (h.length > 22) return "22 characters at most.";
  if (!HANDLE_RE.test(h)) return "Letters, numbers and _ only.";
  const lower = h.toLowerCase();
  if (!isAdmin && RESERVED.some((w) => lower.includes(w)))
    return "That one sounds like us. Pick your own.";
  if (BLOCKED.some((w) => lower.includes(w))) return "Not that one. Keep it clean.";
  return null;
}
