import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/**
 * Welcome discount (Pedido 25): one SC10-XXXXXX code per account, made by the database with the
 * profile. The owner reads only theirs; admins read all and approve at the card-show table.
 */
export type WelcomeDiscount = { code: string; used_at: string | null };

export const CODE_RE = /^SC10-[A-HJ-NP-Z2-9]{6}$/;

/** Accepts what a person types or a QR holds: spaces, lower case, missing dash. */
export function normalizeCode(raw: string): string {
  const s = raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return s.startsWith("SC10") ? `SC10-${s.slice(4)}` : s;
}

export const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

export const myWelcomeQueryOptions = (userId: string) =>
  queryOptions({
    queryKey: ["welcome-discount", userId],
    queryFn: async (): Promise<WelcomeDiscount | null> => {
      const { data, error } = await supabase
        .from("welcome_discounts")
        .select("code, used_at")
        .eq("user_id", userId)
        .maybeSingle();
      if (error) throw new Error(error.message);
      return data;
    },
  });

export type CodeOwner = {
  user_id: string;
  handle: string;
  display_name: string | null;
  used_at: string | null;
  is_self: boolean;
};

/** Admin: whose code this is, or null when it doesn't exist. */
export async function lookupCode(code: string): Promise<CodeOwner | null> {
  const { data, error } = await supabase.rpc("collector_code_lookup", { _code: code });
  if (error) throw new Error(error.message);
  return data?.[0] ?? null;
}

/** Admin: marks the code used. The database refuses unknown, used and own codes. */
export async function approveWelcome(code: string): Promise<void> {
  const { error } = await supabase.rpc("approve_welcome_discount", { _code: code });
  if (error) throw new Error(error.message);
}
