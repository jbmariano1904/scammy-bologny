/**
 * Collector levels (Pedido 16): by number of cards bought. Names, thresholds and perks live in
 * site_settings ("levels") and are edited in the admin. The perks are the owner's promises to
 * customers, so they start empty — a level without one shows only its name — and the site never
 * applies any of them by itself.
 */
export type Level = { name: string; cards: number; perk: string };

export const DEFAULT_LEVELS: Level[] = [
  { name: "Rookie", cards: 0, perk: "" },
  { name: "Starter", cards: 3, perk: "" },
  { name: "Veteran", cards: 8, perk: "" },
  { name: "Hall of Famer", cards: 15, perk: "" },
];

/** Whatever is stored, as a clean list: named, whole thresholds, lowest first, starting at 0. */
export function cleanLevels(raw: unknown): Level[] {
  if (!Array.isArray(raw)) return DEFAULT_LEVELS;
  const levels = raw
    .map((l: Partial<Record<keyof Level, unknown>> | null) => ({
      name: String(l?.name ?? "")
        .trim()
        .slice(0, 30),
      cards: Math.max(0, Math.round(Number(l?.cards) || 0)),
      perk: String(l?.perk ?? "")
        .trim()
        .slice(0, 140),
    }))
    .filter((l) => l.name !== "")
    .sort((a, b) => a.cards - b.cards);
  if (levels.length === 0) return DEFAULT_LEVELS;
  if (levels[0].cards !== 0) levels[0] = { ...levels[0], cards: 0 };
  return levels;
}

/** Where a collector with `count` cards stands: their level, the next one and the way there. */
export function levelFor(levels: Level[], count: number) {
  let index = 0;
  levels.forEach((l, i) => {
    if (count >= l.cards) index = i;
  });
  const current = levels[index];
  const next = levels[index + 1] ?? null;
  const progress = next ? (count - current.cards) / (next.cards - current.cards) : 1;
  return {
    index,
    current,
    next,
    toNext: next ? next.cards - count : 0,
    progress: Math.min(1, Math.max(0, progress)),
  };
}
