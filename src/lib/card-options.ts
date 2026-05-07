export const CATEGORIES = ["benfica", "football", "tcg"] as const;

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
