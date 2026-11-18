import { queryOptions } from "@tanstack/react-query";
import { dropMyPublicCopies } from "@/lib/collection";
import { supabase } from "@/integrations/supabase/client";
import { SITE_URL } from "@/lib/site";
import type { Collects } from "@/lib/account";

/** A collector's public vault: their card face and which cards are in it. Nothing else. */
export type PublicVault = {
  profile: {
    handle: string;
    club: string | null;
    collects: Collects;
    looking_for: string | null;
    collector_number: number;
    level_override: string | null;
    display_name: string | null;
    center_logo: string | null;
  };
  cardIds: string[];
  /** card id → its certificate code (the /cert page is public). */
  certs: Map<string, string>;
};

export const vaultUrl = (handle: string) => `${SITE_URL}/v/${handle}`;

/** Null for a private vault and for a handle that doesn't exist — the same answer for both. */
export const publicVaultQueryOptions = (handle: string) =>
  queryOptions({
    queryKey: ["public-vault", handle.toLowerCase()],
    queryFn: async (): Promise<PublicVault | null> => {
      if (!/^[A-Za-z0-9_]{3,22}$/.test(handle)) return null;
      const [{ data: prof, error: e1 }, { data: ids, error: e2 }] = await Promise.all([
        supabase.rpc("public_profile", { p_handle: handle }),
        supabase.rpc("public_vault", { p_handle: handle }),
      ]);
      const profile = prof?.[0];
      if (e1 || e2 || !profile) return null;
      return {
        profile: { ...profile, collects: profile.collects as Collects },
        cardIds: (ids ?? []).map((r) => r.card_id),
        certs: new Map((ids ?? []).map((r) => [r.card_id, r.cert_code])),
      };
    },
  });

export async function setVaultPublic(userId: string, value: boolean): Promise<void> {
  // Going private: the public copies of their collection cards come down first.
  if (!value) await dropMyPublicCopies(userId);
  const { error } = await supabase
    .from("profiles")
    .update({ vault_public: value })
    .eq("user_id", userId);
  if (error) throw new Error(error.message);
}
