/**
 * Collector levels (Pedido 16): by number of cards bought. Names, thresholds and perks live in
 * site_settings ("levels") and are edited in the admin. The perks are the owner's promises to
 * customers, so they start empty — a level without one shows only its name — and the site never
 * applies any of them by itself.
 *
 * Levels by hand (Pedido 18): a level marked `manual` is never reached by buying — an admin gives
 * it (profiles.level_override, by name). Any level chosen by hand overrides the automatic one.
 */
export type Level = { name: string; cards: number; perk: string; manual?: boolean };

export const HOBBY_LEGEND: Level = { name: "Hobby Legend", cards: 0, perk: "", manual: true };

export const DEFAULT_LEVELS: Level[] = [
  { name: "Rookie", cards: 0, perk: "" },
  { name: "Starter", cards: 3, perk: "" },
  { name: "Veteran", cards: 8, perk: "" },
  { name: "Hall of Famer", cards: 15, perk: "" },
  HOBBY_LEGEND,
];

/**
 * Whatever is stored, as a clean list: the automatic levels named, whole thresholds, lowest
 * first, starting at 0; then the levels given by hand. Lists saved before there were levels by
 * hand get Hobby Legend added.
 */
export function cleanLevels(raw: unknown): Level[] {
  if (!Array.isArray(raw)) return DEFAULT_LEVELS;
  const all = raw
    .map((l: Partial<Record<keyof Level, unknown>> | null) => ({
      name: String(l?.name ?? "")
        .trim()
        .slice(0, 30),
      cards: Math.max(0, Math.round(Number(l?.cards) || 0)),
      perk: String(l?.perk ?? "")
        .trim()
        .slice(0, 140),
      manual: l?.manual === true,
    }))
    .filter((l) => l.name !== "");
  const auto = all.filter((l) => !l.manual).sort((a, b) => a.cards - b.cards);
  const byHand = all.filter((l) => l.manual).map((l) => ({ ...l, cards: 0 }));
  const levels = auto.length ? auto : DEFAULT_LEVELS.filter((l) => !l.manual);
  if (levels[0].cards !== 0) levels[0] = { ...levels[0], cards: 0 };
  return [...levels, ...(byHand.length ? byHand : [HOBBY_LEGEND])];
}

/** Where a collector with `count` cards stands on the automatic ladder. */
export function levelFor(levels: Level[], count: number) {
  const ladder = levels.filter((l) => !l.manual);
  let index = 0;
  ladder.forEach((l, i) => {
    if (count >= l.cards) index = i;
  });
  const current = ladder[index];
  const next = ladder[index + 1] ?? null;
  const progress = next ? (count - current.cards) / (next.cards - current.cards) : 1;
  return {
    index,
    current,
    next,
    toNext: next ? next.cards - count : 0,
    progress: Math.min(1, Math.max(0, progress)),
  };
}

/** The level a collector shows: the one an admin chose, if it still exists, or the automatic one. */
export function collectorLevel(
  levels: Level[],
  count: number,
  override: string | null | undefined,
): { level: Level; byHand: boolean } {
  const chosen = override ? levels.find((l) => l.name === override) : undefined;
  return chosen
    ? { level: chosen, byHand: true }
    : { level: levelFor(levels, count).current, byHand: false };
}
