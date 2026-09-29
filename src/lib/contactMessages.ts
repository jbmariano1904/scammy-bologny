import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type ContactMessage = {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  read: boolean;
  created_at: string;
};

/** Mirrors the CHECK constraints on public.contact_messages — change both together. */
export const CONTACT_LIMITS = { name: 100, email: 254, subject: 100, message: 5000 } as const;

export type ContactInput = Pick<ContactMessage, "name" | "email" | "subject" | "message">;

/** Returns an error message, or null when the input fits the table's constraints. */
export function validateContact(input: ContactInput): string | null {
  for (const key of ["name", "email", "subject", "message"] as const) {
    const v = input[key].trim();
    if (!v) return `Please fill in the ${key}.`;
    if (v.length > CONTACT_LIMITS[key]) {
      return `The ${key} is too long (max ${CONTACT_LIMITS[key]} characters).`;
    }
  }
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(input.email.trim())) {
    return "That email doesn't look right.";
  }
  return null;
}

/** Throws when the insert fails — the caller only shows "sent" once this resolves. */
export async function sendContactMessage(input: ContactInput): Promise<void> {
  const invalid = validateContact(input);
  if (invalid) throw new Error(invalid);
  // No .select() after the insert: visitors have no SELECT policy, so asking for the row back
  // would fail even though the message was stored.
  const { error } = await supabase.from("contact_messages").insert({
    name: input.name.trim(),
    email: input.email.trim(),
    subject: input.subject.trim(),
    message: input.message.trim(),
  });
  if (error) throw new Error(error.message);
}

export const contactMessagesQueryOptions = () =>
  queryOptions({
    queryKey: ["contact-messages"],
    queryFn: async (): Promise<ContactMessage[]> => {
      const { data, error } = await supabase
        .from("contact_messages")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

export const unreadContactCountQueryOptions = () =>
  queryOptions({
    queryKey: ["contact-messages", "unread"],
    queryFn: async (): Promise<number> => {
      const { count, error } = await supabase
        .from("contact_messages")
        .select("id", { count: "exact", head: true })
        .eq("read", false);
      if (error) throw error;
      return count ?? 0;
    },
    refetchInterval: 60_000,
  });
