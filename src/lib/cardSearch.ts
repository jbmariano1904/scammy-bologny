import type { Card } from "./cards.ts";

/**
 * Text search over cards, shared by the site's search (SearchDialog) and the admin's card list
 * (Pedido 32). Plain functions with no imports, so they can be tested with `node --test`.
 */

export const DIACRITICS_RE = new RegExp("[\\u0300-\\u036f]", "g");

// Trimmed and space-collapsed: several `player` values in the table carry a trailing space, and
// without this they never match the same name inside the title.
export const normalise = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(DIACRITICS_RE, "").replace(/\s+/g, " ").trim();

/** The words of a query, normalised ("Dí  María" → ["di", "maria"]); none for a blank one. */
export const queryWords = (raw: string): string[] => {
  const q = normalise(raw);
  return q ? q.split(" ") : [];
};

/** Every word somewhere in the (normalised) haystack, in any order and any field. */
export const matchesAll = (haystack: string, words: string[]) =>
  words.every((w) => haystack.includes(w));

type AdminSearchable = Pick<
  Card,
  | "title"
  | "player"
  | "players"
  | "team"
  | "teams"
  | "collection"
  | "card_number"
  | "slug"
  | "certification_number"
>;

/** What the admin's search looks through, normalised once per card. */
export function adminHaystack(c: AdminSearchable): string {
  return normalise(
    [
      c.title,
      c.player,
      ...(c.players ?? []),
      c.team,
      ...(c.teams ?? []),
      c.collection,
      c.card_number,
      c.slug,
      c.certification_number,
    ]
      .filter(Boolean)
      .join(" "),
  );
}
