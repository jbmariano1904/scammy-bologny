import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/**
 * Purchases (Pedido 16): a sale the admin tied to a buyer's email. Only the admin and the
 * buyer ever read one — the email and the price paid never reach a public page.
 */
export type Purchase = {
  id: string;
  card_id: string;
  buyer_email: string;
  user_id: string | null;
  purchased_at: string;
  cert_code: string;
  packing_video_path: string | null;
  price_paid: number | null;
  created_at: string;
};

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/** The admin's input, checked before it goes to the database. Returns an error or null. */
export function buyerProblem(email: string, price: string): string | null {
  const e = email.trim();
  if (e && (e.length > 254 || !EMAIL_RE.test(e))) return "That buyer email doesn't look right.";
  if (price.trim() && !(Number(price.replace(",", ".")) >= 0))
    return "The price paid must be a number.";
  if (price.trim() && !e) return "Add the buyer's email to record what they paid.";
  return null;
}

export async function addPurchase(input: {
  cardId: string;
  email: string;
  price?: string;
  purchasedAt?: string;
}): Promise<void> {
  const price = input.price?.trim() ? Number(input.price.replace(",", ".")) : null;
  const { error } = await supabase.from("purchases").insert({
    card_id: input.cardId,
    buyer_email: input.email.trim().toLowerCase(),
    price_paid: price,
    ...(input.purchasedAt ? { purchased_at: input.purchasedAt } : {}),
  });
  if (error) throw new Error(error.message);
}

/** Admin: the purchases tied to one card. */
export const cardPurchasesQueryOptions = (cardId: string) =>
  queryOptions({
    queryKey: ["purchases", "card", cardId],
    queryFn: async (): Promise<Purchase[]> => {
      const { data, error } = await supabase
        .from("purchases")
        .select("*")
        .eq("card_id", cardId)
        .order("purchased_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as Purchase[];
    },
  });

/** The signed-in buyer's own purchases (RLS lets nobody else's through). */
export const myPurchasesQueryOptions = (userId: string | undefined) =>
  queryOptions({
    queryKey: ["purchases", "mine", userId ?? "none"],
    enabled: !!userId,
    queryFn: async (): Promise<Purchase[]> => {
      const { data, error } = await supabase
        .from("purchases")
        .select("*")
        .eq("user_id", userId!)
        .order("purchased_at", { ascending: false });
      // No table yet: no purchases.
      if (error) return [];
      return (data ?? []) as Purchase[];
    },
  });
