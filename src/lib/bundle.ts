import { useSyncExternalStore } from "react";
import { canOffer, type Card } from "@/lib/cards";

/**
 * "Build a bundle": the card ids the visitor gathered, kept in this browser's localStorage
 * only. Nothing is sent until they ask for the bundle.
 */
const KEY = "scammy:bundle";
const CHANGED = "scammy:bundle-changed";
/** Matches the cap on requests.card_ids. */
export const BUNDLE_MAX = 30;

let cache: { raw: string | null; ids: string[] } = { raw: null, ids: [] };

function read(): string[] {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {
    return cache.ids;
  }
  // Same array while nothing changed, so useSyncExternalStore doesn't loop.
  if (raw === cache.raw) return cache.ids;
  let ids: string[] = [];
  try {
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (Array.isArray(parsed)) ids = parsed.filter((x): x is string => typeof x === "string");
  } catch {
    ids = [];
  }
  cache = { raw, ids };
  return ids;
}

function write(ids: string[]) {
  try {
    if (ids.length) localStorage.setItem(KEY, JSON.stringify(ids.slice(0, BUNDLE_MAX)));
    else localStorage.removeItem(KEY);
  } catch {
    // storage blocked: the bundle just doesn't stick
  }
  window.dispatchEvent(new Event(CHANGED));
}

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGED, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGED, onChange);
  };
}

const EMPTY: string[] = [];

/** The ids in the bundle. Always empty on the server and on the first client render. */
export function useBundle(): string[] {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

export function toggleInBundle(id: string) {
  const ids = read();
  if (ids.includes(id)) write(ids.filter((x) => x !== id));
  else if (ids.length < BUNDLE_MAX) write([...ids, id]);
}

export function setBundle(ids: string[]) {
  write(ids);
}

/** Same rule as offers: something you can actually buy right now. */
export const canBundle = (card: Card) => canOffer(card);

/** The bundle price, when the shop's discount is on and the bundle is big enough; else null. */
export function bundlePrice(
  total: number,
  count: number,
  rule: { enabled: boolean; minCards: number; pct: number },
): number | null {
  if (!rule.enabled || count < rule.minCards || rule.pct <= 0) return null;
  return Math.round(total * (1 - rule.pct / 100));
}
