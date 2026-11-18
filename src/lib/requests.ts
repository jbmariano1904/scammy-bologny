import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { CONTACT_LIMITS } from "@/lib/contactMessages";
import { markSent, tooSoonMessage } from "@/lib/formGuard";

export type RequestKind = "offer" | "bundle" | "find" | "sell" | "break";
export type RequestStatus = "new" | "answered" | "closed";

export const REQUEST_KINDS: { key: RequestKind; label: string }[] = [
  { key: "offer", label: "Offers" },
  { key: "bundle", label: "Bundles" },
  { key: "find", label: "Find me a card" },
  { key: "sell", label: "Sell to us" },
  { key: "break", label: "Break spots" },
];

export type VisitorRequest = {
  id: string;
  kind: RequestKind;
  name: string;
  email: string;
  message: string | null;
  data: Record<string, unknown>;
  card_ids: string[];
  status: RequestStatus;
  read: boolean;
  created_at: string;
};

/** Mirrors the CHECK constraints on public.requests (same as contact messages). */
export const REQUEST_LIMITS = {
  name: CONTACT_LIMITS.name,
  email: CONTACT_LIMITS.email,
  message: CONTACT_LIMITS.message,
} as const;

export type RequestInput = {
  kind: RequestKind;
  name: string;
  email: string;
  message?: string;
  data?: Record<string, Json>;
  card_ids?: string[];
};

/** Returns an error message, or null when the input fits the table's constraints. */
export function validateRequest(input: RequestInput): string | null {
  const name = input.name.trim();
  const email = input.email.trim();
  if (!name) return "Please fill in your name.";
  if (name.length > REQUEST_LIMITS.name)
    return `The name is too long (max ${REQUEST_LIMITS.name}).`;
  if (!email) return "Please fill in your email.";
  if (email.length > REQUEST_LIMITS.email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return "That email doesn't look right.";
  }
  if ((input.message ?? "").trim().length > REQUEST_LIMITS.message) {
    return `The message is too long (max ${REQUEST_LIMITS.message} characters).`;
  }
  return null;
}

/**
 * Files a request. Throws on any failure — the caller only says "received" once this resolves.
 * `honeypot` is the trap field's value: when it's filled the send is faked and nothing is stored.
 */
export async function sendRequest(input: RequestInput, honeypot = ""): Promise<void> {
  if (honeypot) return;
  const soon = tooSoonMessage();
  if (soon) throw new Error(soon);
  const invalid = validateRequest(input);
  if (invalid) throw new Error(invalid);
  // No .select() after the insert: visitors have no SELECT policy.
  const { error } = await supabase.from("requests").insert({
    kind: input.kind,
    name: input.name.trim(),
    email: input.email.trim(),
    message: input.message?.trim() || null,
    data: input.data ?? {},
    card_ids: input.card_ids ?? [],
  });
  if (error) throw new Error(error.message);
  markSent();
}

export const requestsQueryOptions = () =>
  queryOptions({
    queryKey: ["requests"],
    queryFn: async (): Promise<VisitorRequest[]> => {
      const { data, error } = await supabase
        .from("requests")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as VisitorRequest[];
    },
  });

export const unreadRequestsCountQueryOptions = () =>
  queryOptions({
    queryKey: ["requests", "unread"],
    queryFn: async (): Promise<number> => {
      const { count, error } = await supabase
        .from("requests")
        .select("id", { count: "exact", head: true })
        .eq("read", false);
      if (error) throw error;
      return count ?? 0;
    },
    refetchInterval: 60_000,
  });
