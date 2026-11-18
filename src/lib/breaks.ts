import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { markSent, tooSoonMessage } from "@/lib/formGuard";

/**
 * The break room (Pedido 17). Everything sits behind site_settings shop.breaks_enabled, off by
 * default — the database functions return nothing while it's off. Reserving isn't paying: it
 * files a request and puts the spots on hold until the admin confirms or frees them.
 */
export type BreakStatus = "draft" | "open" | "full" | "done";
export type SpotStatus = "available" | "requested" | "taken";
export const BREAK_STATUSES: BreakStatus[] = ["draft", "open", "full", "done"];
export const SPOT_STATUSES: SpotStatus[] = ["available", "requested", "taken"];

export type PublicBreak = {
  id: string;
  title: string;
  product: string | null;
  description: string | null;
  status: "open" | "full";
  live_url: string | null;
};
export type PublicSpot = { id: string; name: string; price: number; status: SpotStatus };

export const publicBreakQueryOptions = () =>
  queryOptions({
    queryKey: ["breaks", "public"],
    queryFn: async (): Promise<{ brk: PublicBreak; spots: PublicSpot[] } | null> => {
      const { data, error } = await supabase.rpc("public_break");
      const brk = !error ? (data?.[0] as PublicBreak | undefined) : undefined;
      if (!brk) return null;
      const { data: spots, error: e2 } = await supabase.rpc("public_break_spots", {
        p_break: brk.id,
      });
      if (e2) return null;
      return {
        brk,
        spots: (spots ?? []).map((s) => ({
          ...s,
          price: Number(s.price),
          status: s.status as SpotStatus,
        })),
      };
    },
  });

export function reserveProblem(spots: string[], name: string, email: string): string | null {
  if (spots.length === 0) return "Pick at least one spot.";
  if (!name.trim()) return "Please fill in your name.";
  if (name.trim().length > 100) return "The name is too long (max 100).";
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim()) || email.trim().length > 254)
    return "That email doesn't look right.";
  return null;
}

/** Holds the spots, all or nothing. Throws with the database's message if one was just taken. */
export async function reserveSpots(
  breakId: string,
  spots: string[],
  name: string,
  email: string,
): Promise<void> {
  const problem = reserveProblem(spots, name, email) ?? tooSoonMessage();
  if (problem) throw new Error(problem);
  const { error } = await supabase.rpc("reserve_break_spots", {
    p_break: breakId,
    p_spots: spots,
    p_name: name.trim(),
    p_email: email.trim(),
  });
  if (error) throw new Error(error.message);
  markSent();
}

/**
 * Admin's pasted list: one spot per line, the price as the last number on the line —
 * "Benfica, 25", "FC Porto - 30", "Real Madrid €45". Lines without a price are skipped.
 */
export function parseSpotList(text: string): { name: string; price: number }[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .map((line) => {
      const m = line.match(/^(.*?)[\s,;:–—-]*€?\s*(\d+(?:[.,]\d{1,2})?)\s*€?$/);
      if (!m) return null;
      const name = m[1].replace(/[\s,;:–—-]+$/, "").trim();
      const price = Number(m[2].replace(",", "."));
      return name && name.length <= 60 ? { name, price } : null;
    })
    .filter((x): x is { name: string; price: number } => x !== null);
}

// ── Admin ────────────────────────────────────────────────────────────────────────────────────

export type BreakRow = {
  id: string;
  title: string;
  product: string | null;
  description: string | null;
  status: BreakStatus;
  live_url: string | null;
  created_at: string;
};
export type SpotRow = {
  id: string;
  break_id: string;
  name: string;
  price: number;
  status: SpotStatus;
  sort: number;
  request_id: string | null;
};

export const adminBreaksQueryOptions = () =>
  queryOptions({
    queryKey: ["breaks", "admin"],
    queryFn: async (): Promise<{ breaks: BreakRow[]; spots: SpotRow[] }> => {
      const [b, s] = await Promise.all([
        supabase.from("breaks").select("*").order("created_at", { ascending: false }),
        supabase.from("break_spots").select("*").order("sort").order("name"),
      ]);
      if (b.error) throw b.error;
      if (s.error) throw s.error;
      return {
        breaks: (b.data ?? []).map((x) => ({ ...x, status: x.status as BreakStatus })),
        spots: (s.data ?? []).map((x) => ({
          ...x,
          price: Number(x.price),
          status: x.status as SpotStatus,
        })),
      };
    },
  });
