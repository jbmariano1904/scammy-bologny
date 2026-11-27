/**
 * Pedido 31: a card's brand is its maker, found in the collection name from a known list —
 * never the collection's second-to-last word ("25/26 Topps Los Blancos" is Topps, not "Los").
 * Whole words only, any case; when two makers appear, the first one in the name wins. No match:
 * no brand (the cell isn't shown), never a guess.
 */
export const BRANDS = [
  "Topps",
  "Panini",
  "Futera",
  "Leaf",
  "Upper Deck",
  "Fleer",
  "Donruss",
  "Bowman",
  "Merlin",
  "Sage",
  "TMG",
] as const;

const PATTERNS = BRANDS.map((name) => ({
  name,
  re: new RegExp(`(?<![\\p{L}\\p{N}])${name.replace(" ", "\\s+")}(?![\\p{L}\\p{N}])`, "iu"),
}));

export function cardBrand(collection: string | null | undefined): string {
  if (!collection) return "";
  let best: { name: string; at: number } | null = null;
  for (const { name, re } of PATTERNS) {
    const m = re.exec(collection);
    if (m && (!best || m.index < best.at)) best = { name, at: m.index };
  }
  return best?.name ?? "";
}
