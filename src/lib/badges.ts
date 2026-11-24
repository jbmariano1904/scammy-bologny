import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { SITE_URL } from "@/lib/site";
import type { BadgeFace } from "@/lib/collectorCard";

/**
 * Card-show badges (Pedido 25, passo 8). An event per card show; a badge per visitor the table
 * gave one to, by their collector QR. Each event can unlock one offer, written by the shop.
 */
export type ShowEvent = {
  id: string;
  name: string;
  starts_on: string;
  ends_on: string;
  city: string | null;
  badge_image_url: string | null;
  offer_text: string | null;
  offer_expires_on: string | null;
  active: boolean;
};

export type MyBadge = {
  event: ShowEvent;
  awarded_at: string;
  offer_used_at: string | null;
};

/** Badges kept in public/badges are loaded from the page's own origin (no CORS for the canvas). */
export function badgeSrc(url: string | null | undefined): string | null {
  if (!url) return null;
  return url.startsWith(`${SITE_URL}/badges/`) ? url.slice(SITE_URL.length) : url;
}

/** "NOV 26" */
export const badgeWhen = (date: string) => {
  const d = new Date(`${date}T12:00:00Z`);
  return `${d.toLocaleString("en-GB", { month: "short", timeZone: "UTC" }).toUpperCase()} ${String(d.getUTCFullYear()).slice(2)}`;
};

/** "Stadium Card Show" → "SCS"; one word → its first 4 letters. */
export const badgeShort = (name: string) => {
  const words = name.trim().split(/\s+/).filter(Boolean);
  return (
    words.length > 1
      ? words
          .map((w) => w[0])
          .join("")
          .slice(0, 4)
      : (words[0] ?? "").slice(0, 4)
  ).toUpperCase();
};

export const toBadgeFace = (
  e: Pick<ShowEvent, "id" | "name" | "starts_on" | "badge_image_url">,
): BadgeFace => ({
  id: e.id,
  name: e.name,
  when: badgeWhen(e.starts_on),
  imageUrl: badgeSrc(e.badge_image_url),
});

/** Today in Lisbon, as the database counts offer expiry. */
const lisbonToday = () => new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Lisbon" });

export type OfferState = "ready" | "used" | "expired";
export function offerState(
  b: { offer_used_at: string | null },
  e: Pick<ShowEvent, "offer_expires_on">,
): OfferState {
  if (b.offer_used_at) return "used";
  if (e.offer_expires_on && e.offer_expires_on < lisbonToday()) return "expired";
  return "ready";
}

const EVENT_COLS =
  "id, name, starts_on, ends_on, city, badge_image_url, offer_text, offer_expires_on, active";

async function eventsById(ids: string[]): Promise<Map<string, ShowEvent>> {
  if (!ids.length) return new Map();
  const { data, error } = await supabase.from("events").select(EVENT_COLS).in("id", ids);
  if (error) throw new Error(error.message);
  return new Map((data ?? []).map((e) => [e.id, e]));
}

/** A collector's badges, oldest first. Their own (RLS), or anyone's for an admin. */
export async function badgesOf(userId: string): Promise<MyBadge[]> {
  const { data, error } = await supabase
    .from("event_badges")
    .select("event_id, awarded_at, offer_used_at")
    .eq("user_id", userId)
    .order("awarded_at", { ascending: true });
  if (error) throw new Error(error.message);
  const events = await eventsById((data ?? []).map((b) => b.event_id));
  return (data ?? []).flatMap((b) => {
    const event = events.get(b.event_id);
    return event ? [{ event, awarded_at: b.awarded_at, offer_used_at: b.offer_used_at }] : [];
  });
}

export const myBadgesQueryOptions = (userId: string) =>
  queryOptions({ queryKey: ["badges", userId], queryFn: () => badgesOf(userId) });

export const eventsQueryOptions = () =>
  queryOptions({
    queryKey: ["events"],
    queryFn: async (): Promise<ShowEvent[]> => {
      const { data, error } = await supabase
        .from("events")
        .select(EVENT_COLS)
        .order("starts_on", { ascending: false });
      if (error) throw new Error(error.message);
      return data ?? [];
    },
  });

/** Public card: only when the vault is public and its owner switched badges on. */
export const publicBadgesQueryOptions = (handle: string) =>
  queryOptions({
    queryKey: ["public-badges", handle.toLowerCase()],
    queryFn: async (): Promise<BadgeFace[]> => {
      const { data, error } = await supabase.rpc("public_badges", { _handle: handle });
      if (error) return [];
      return (data ?? []).map((b) =>
        toBadgeFace({
          id: b.event_id,
          name: b.name,
          starts_on: b.starts_on,
          badge_image_url: b.badge_image_url,
        }),
      );
    },
  });

export async function awardBadge(code: string, eventId: string) {
  const { error } = await supabase.rpc("award_event_badge", { _code: code, _event_id: eventId });
  if (error) throw new Error(error.message);
}

export async function redeemOffer(code: string, eventId: string) {
  const { error } = await supabase.rpc("use_event_offer", { _code: code, _event_id: eventId });
  if (error) throw new Error(error.message);
}
