import { supabase } from "@/integrations/supabase/client";
import { cardPlayers, cardTeams, normalise, type Card } from "@/lib/cards";
import { markSent, tooSoonMessage } from "@/lib/formGuard";

/**
 * "Get alerts for": a visitor's wish to hear about new cards of a player, a club or a type.
 * The site only keeps the list — it sends nothing. Emailing needs a sending service and a
 * decision by the owner (see the session report).
 */
export type AlertKind = "player" | "team" | "type";
export type AlertType = "autograph" | "numbered" | "graded";
export type AlertKey = { kind: AlertKind; value: string; label: string };
export type CardAlertRow = {
  id: string;
  email: string;
  kind: AlertKind;
  value: string;
  code: string;
  created_at: string;
};

const TYPE_LABEL: Record<AlertType, string> = {
  autograph: "Autographs",
  numbered: "Numbered cards",
  graded: "Graded cards",
};

function cardTypes(
  card: Pick<
    Card,
    "is_autograph_or_hit" | "is_hand_signed" | "is_numbered" | "card_number" | "is_graded"
  >,
): AlertType[] {
  const types: AlertType[] = [];
  if (card.is_autograph_or_hit || card.is_hand_signed) types.push("autograph");
  if (card.is_numbered || /\/\s*\d/.test(card.card_number ?? "")) types.push("numbered");
  if (card.is_graded) types.push("graded");
  return types;
}

/** What a visitor can follow from this card: its players, its clubs and its types. */
export function alertKeysFor(card: Card): AlertKey[] {
  const seen = new Set<string>();
  const keys: AlertKey[] = [];
  const add = (kind: AlertKind, value: string, label = value) => {
    const v = value.trim();
    const id = `${kind}:${normalise(v)}`;
    if (!v || seen.has(id)) return;
    seen.add(id);
    keys.push({ kind, value: v, label });
  };
  for (const p of cardPlayers(card)) add("player", p);
  for (const t of cardTeams(card)) add("team", t);
  for (const t of cardTypes(card)) add("type", t, TYPE_LABEL[t]);
  return keys;
}

export const alertKeyLabel = (k: Pick<AlertKey, "kind" | "value">) =>
  k.kind === "type" ? (TYPE_LABEL[k.value as AlertType] ?? k.value) : k.value;

/** Does this stored alert ask about this card? Names compared without accents or capitals. */
export function alertMatches(alert: Pick<CardAlertRow, "kind" | "value">, card: Card): boolean {
  const v = normalise(alert.value);
  return alertKeysFor(card).some((k) => k.kind === alert.kind && normalise(k.value) === v);
}

/**
 * Signs the email up for the picked alerts. Returns the code for the unsubscribe link. Throws on
 * any failure. `honeypot` filled = a bot: pretend it worked, store nothing.
 */
export async function subscribeAlerts(
  email: string,
  picked: AlertKey[],
  honeypot = "",
): Promise<string> {
  const code = crypto.randomUUID();
  if (honeypot) return code;
  const soon = tooSoonMessage();
  if (soon) throw new Error(soon);
  const e = email.trim().toLowerCase();
  if (!e || e.length > 254 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) {
    throw new Error("That email doesn't look right.");
  }
  if (picked.length === 0) throw new Error("Pick at least one alert.");
  const { error } = await supabase.rpc("subscribe_card_alerts", {
    p_email: e,
    p_items: picked.map(({ kind, value }) => ({ kind, value })),
    p_code: code,
  });
  if (error) throw new Error(error.message);
  markSent();
  return code;
}

export async function unsubscribeAlerts(code: string): Promise<number> {
  const { data, error } = await supabase.rpc("unsubscribe_card_alerts", { p_code: code });
  if (error) throw new Error(error.message);
  return Number(data ?? 0);
}

/** Admin only. */
export async function fetchCardAlerts(): Promise<CardAlertRow[]> {
  const { data, error } = await supabase.from("card_alerts").select("*");
  if (error) throw error;
  return (data ?? []) as CardAlertRow[];
}
