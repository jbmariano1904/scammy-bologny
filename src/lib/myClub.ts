import { useSyncExternalStore } from "react";
import { availableCards, cardTeams, normalise, type Card } from "@/lib/cards";
import { isFootballCard } from "@/lib/playerStats";

/**
 * "My club": the visitor picks a club once and its cards come first. The choice lives in this
 * browser's localStorage and nowhere else — no account, nothing sent to us.
 */
const KEY = "scammy:club";
const CHANGED = "scammy:club-changed";

function read(): string | null {
  try {
    return localStorage.getItem(KEY) || null;
  } catch {
    return null; // storage blocked: behave as if no club was picked
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGED, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGED, onChange);
  };
}

export function setMyClub(club: string | null) {
  try {
    if (club) localStorage.setItem(KEY, club);
    else localStorage.removeItem(KEY);
  } catch {
    // storage blocked: the pick just doesn't stick
  }
  window.dispatchEvent(new Event(CHANGED));
}

/** The picked club, or null. Always null on the server and on the first client render. */
export function useMyClub(): string | null {
  return useSyncExternalStore(subscribe, read, () => null);
}

/** Clubs with at least one football card for sale, one spelling each, A to Z. */
export function clubOptions(cards: Card[]): string[] {
  const byKey = new Map<string, string>();
  for (const card of availableCards(cards)) {
    if (!isFootballCard(card)) continue;
    for (const team of cardTeams(card)) {
      const key = normalise(team);
      if (key && !byKey.has(key)) byKey.set(key, team.trim());
    }
  }
  return [...byKey.values()].sort((a, b) => a.localeCompare(b));
}

export function isClubCard(card: Pick<Card, "team" | "teams">, club: string | null): boolean {
  if (!club) return false;
  const key = normalise(club);
  return cardTeams(card).some((team) => normalise(team) === key);
}

/** The picked ones first; everything else keeps the order it came in. */
export function mineFirst<T>(items: T[], isMine: (item: T) => boolean): T[] {
  return [...items.filter(isMine), ...items.filter((item) => !isMine(item))];
}
