import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/**
 * Drops: cards with `drop_at` in the future are locked. The database doesn't hand them to
 * visitors at all (RLS on `cards`), so all the site can know beforehand is what upcoming_drop()
 * says: when, what it's called and how many cards.
 */
export type UpcomingDrop = {
  /** When the cards unlock, in ms since the epoch. */
  at: number;
  name: string | null;
  count: number;
  /** The server's clock when it answered, and our own monotonic clock at that same moment:
   * the countdown runs on the server's time, whatever the visitor's clock says. */
  serverNow: number;
  receivedAt: number;
};

async function fetchUpcomingDrop(): Promise<UpcomingDrop | null> {
  const { data, error } = await supabase.rpc("upcoming_drop");
  const row = data?.[0];
  // Optional block: no function, no answer or no drop scheduled all mean "nothing coming".
  if (error || !row?.drop_at) return null;
  return {
    at: Date.parse(row.drop_at),
    name: row.drop_name?.trim() || null,
    count: Number(row.card_count),
    serverNow: Date.parse(row.server_now),
    receivedAt: performance.now(),
  };
}

export const upcomingDropQueryOptions = () =>
  queryOptions({ queryKey: ["upcoming_drop"], queryFn: fetchUpcomingDrop, staleTime: 60_000 });

/** Milliseconds until the drop, measured on the server's clock. */
export const msUntilDrop = (drop: UpcomingDrop) =>
  drop.at - (drop.serverNow + (performance.now() - drop.receivedAt));

export const isLocked = (card: { drop_at: string | null }) =>
  !!card.drop_at && Date.parse(card.drop_at) > Date.now();

/** `<input type="datetime-local">` speaks local time without a zone; the database stores an instant. */
export function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

export function fromLocalInput(value: string): string | null {
  const t = value ? new Date(value).getTime() : NaN;
  return Number.isNaN(t) ? null : new Date(t).toISOString();
}
