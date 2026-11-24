import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { cardPlayers, slugifyName, type Card } from "@/lib/cards";

/**
 * A player's season numbers. A scheduled task fills them in every Monday: games, goals and
 * assists for the current club in all competitions from Soccerway, the last rated matches from
 * FotMob. `season` carries the club ("2026/27 · Benfica"). Correctable in the admin until the
 * next run.
 */
export type PlayerStats = {
  player_key: string;
  player_name: string;
  season: string;
  games: number;
  goals: number;
  assists: number;
  /** Ratings of the last matches, oldest first, 0–10. Null = not filled in. */
  last5: number[] | null;
  updated_at: string;
};

/** How players are matched: no accents, no capitals. "Di María" and "di maria" are one player. */
export const playerKey = slugifyName;

export const isFootballCard = (card: Pick<Card, "category">) =>
  card.category === "football" || card.category === "benfica";

async function fetchPlayerStats(): Promise<PlayerStats[]> {
  const { data, error } = await supabase.from("player_stats").select("*");
  // The block is optional: with the table missing (migration not applied yet) or unreachable,
  // the card page simply shows no player form instead of breaking.
  if (error) return [];
  return (data ?? []) as PlayerStats[];
}

export const playerStatsQueryOptions = () =>
  queryOptions({ queryKey: ["player_stats"], queryFn: fetchPlayerStats });

/** The numbers to show on a card: the first of its players that has any. */
export function cardPlayerStats(
  card: Pick<Card, "player" | "players">,
  stats: PlayerStats[],
): PlayerStats | undefined {
  for (const name of cardPlayers(card)) {
    const found = stats.find((s) => s.player_key === playerKey(name));
    if (found) return found;
  }
  return undefined;
}
