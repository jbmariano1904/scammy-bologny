export const CATEGORIES = ["benfica", "football", "tcg", "boxes-cases", "mystery-packs"] as const;

/** Suggested subcategories per main category (admin can still type custom) */
export const SUBCATEGORIES: Record<string, string[]> = {
  benfica: [
    "Players",
    "Former Players",
    "Legends",
    "Stadium",
    "Liga Portugal",
    "Patch / Auto",
    "Special Edition",
  ],
  football: [
    "Premier League",
    "La Liga",
    "Serie A",
    "Bundesliga",
    "Ligue 1",
    "International",
    "Patch / Auto",
    "Other Leagues",
  ],
  tcg: ["Pokémon", "Magic the Gathering", "Yu-Gi-Oh!", "Lorcana", "One Piece", "Dragon Ball"],
  "boxes-cases": ["Boxes", "Cases"],
  "mystery-packs": ["Mystery Pack", "Mystery Pack Plus", "Mystery Pack Jumbo"],
};

/** Common collections / product lines per category */
export const COLLECTIONS: Record<string, string[]> = {
  benfica: ["Panini SLB Official", "Topps SLB", "Futera Unique", "Other"],
  football: [
    "Topps Chrome",
    "Topps Finest",
    "Topps Stadium Club",
    "Panini Select",
    "Panini Prizm",
    "Panini Mosaic",
    "Panini Donruss",
    "Panini Immaculate",
    "Futera Unique",
    "Other",
  ],
  tcg: [
    "Pokémon 151",
    "Pokémon Scarlet & Violet",
    "Pokémon Paldea Evolved",
    "Pokémon Obsidian Flames",
    "Magic Modern Horizons",
    "Lorcana The First Chapter",
    "Lorcana Rise of the Floodborn",
    "One Piece OP-01",
    "Other",
  ],
  "boxes-cases": ["Topps", "Panini", "Futera", "Pokémon", "Other"],
};

/** Manual condition presets (no grading authority) */
export const MANUAL_CONDITIONS = [
  "Mint",
  "Near Mint",
  "Excellent",
  "Very Good",
  "Good",
  "Poor",
  "Damaged",
] as const;

/** Condition presets for sealed products (boxes/cases) */
export const BOX_CONDITIONS = ["Sealed", "Not Sealed", "Damaged", "Intact"] as const;

export const CARD_TAGS = [
  "Autograph",
  "Auto on card",
  "Patch",
  "Rookie",
  "Numbered",
  "Graded",
  "Hand Signed",
  "Special Parallel",
  "Insert",
  "Jersey Number",
  "Colour Match",
] as const;

/** Markers specific to Boxes & Cases */
export const BOX_TAGS = [
  "Auto Guaranteed",
  "Patch or Auto Guaranteed",
  "Numbered Guaranteed",
] as const;

/** Markers specific to Mystery Packs (extensible: add more entries as needed) */
export const MYSTERY_PACK_TAGS = ["1 Numbered", "2 Numbered", "1 Auto or 1 Patch"] as const;

export const PATCH_TYPES = [
  "Match Worn",
  "Player Worn",
  "Event Worn",
  "Not Match Worn",
  "Unknown",
] as const;

export const GRADING_COMPANIES = ["PSA", "BGS", "SGC", "CGC", "Other"] as const;

export const CARD_TYPES = [
  "Logofractor",
  "Lava",
  "Refractor",
  "X-Fractor",
  "Mojo",
  "Gold",
  "Orange",
  "Red",
  "Black",
  "Base",
  "Insert",
  "Other",
] as const;

/** Graded conditions (PSA / BGS / CGC) — common slabs */
export const GRADED_CONDITIONS = [
  "PSA 10",
  "PSA 9",
  "PSA 8",
  "BGS 9.5",
  "BGS 9",
  "CGC 10",
  "CGC 9.5",
  "CGC 9",
] as const;

/** Classify a category for layout / form / marker purposes */
export type CategoryKind = "card" | "box" | "pack";
export function categoryKind(category: string): CategoryKind {
  if (category === "boxes-cases") return "box";
  if (category === "mystery-packs") return "pack";
  return "card";
}

/** Human label for a category slug */
export function categoryLabel(category: string): string {
  if (category === "boxes-cases") return "Boxes & Cases";
  if (category === "mystery-packs") return "Mystery Packs";
  return category.charAt(0).toUpperCase() + category.slice(1);
}
