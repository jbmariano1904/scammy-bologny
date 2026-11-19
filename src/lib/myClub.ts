import { cardTeams, normalise, type Card } from "@/lib/cards";
import { useAccount } from "@/lib/account";

/**
 * "Your club": the club on the signed-in person's profile (profiles.club), picked when they make
 * their collector card or in their account. Signed out, there's no club and no club ordering.
 */
export function useMyClub(): string | null {
  return useAccount().profile?.club ?? null;
}

/** The old per-browser pick (before Pedido 22). Deleted on load, never copied to the profile. */
export function forgetOldClubPick() {
  try {
    localStorage.removeItem("scammy:club");
  } catch {
    // storage blocked: nothing stored either
  }
}

/** Every club that appears on a card, one spelling each, A to Z. */
export function clubsFromCards(cards: Pick<Card, "team" | "teams">[]): string[] {
  const byKey = new Map<string, string>();
  for (const c of cards)
    for (const t of cardTeams(c)) {
      const k = normalise(t);
      if (k && !byKey.has(k)) byKey.set(k, t.trim());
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
