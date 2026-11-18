import { createServerFn } from "@tanstack/react-start";
import { attachSupabaseAuth } from "@/integrations/supabase/auth-attacher";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { DEFAULT_LEVELS, cleanLevels, levelFor } from "@/lib/levels";
import { displayTitle } from "@/lib/cards";
import { SITE_URL } from "@/lib/site";
import {
  WalletError,
  cardPass,
  cleanIssuerId,
  collectorPass,
  readServiceAccount,
  saveLink,
} from "@/lib/googleWalletCore";

/**
 * "Add to Google Wallet" (Pedido 18). Server functions only: the service account key lives in
 * the server secrets (GOOGLE_WALLET_SERVICE_ACCOUNT_KEY, GOOGLE_WALLET_ISSUER_ID) and never
 * leaves the server. Every request needs a signed-in customer; the profile and the purchase are
 * read with the customer's own session (RLS), so nobody can get someone else's pass.
 * While site_settings shop.google_wallet_enabled is off, only admins get through.
 */
const PER_HOUR = 20;

async function gate(userId: string) {
  const issuerId = cleanIssuerId(process.env.GOOGLE_WALLET_ISSUER_ID);
  const sa = readServiceAccount(process.env.GOOGLE_WALLET_SERVICE_ACCOUNT_KEY);
  if (!issuerId || !sa) return { allowed: false as const };
  const [shop, role] = await Promise.all([
    supabaseAdmin.from("site_settings").select("value").eq("key", "shop").maybeSingle(),
    supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", userId)
      .eq("role", "admin")
      .maybeSingle(),
  ]);
  const enabled =
    (shop.data?.value as { google_wallet_enabled?: unknown } | null)?.google_wallet_enabled ===
    true;
  const allowed = enabled || Boolean(role.data);
  return allowed ? { allowed: true as const, issuerId, sa } : { allowed: false as const };
}

/** Whether to show the button to this customer. Says nothing else. */
export const walletStatus = createServerFn({ method: "GET" })
  .middleware([attachSupabaseAuth, requireSupabaseAuth])
  .handler(async ({ context }) => {
    const g = await gate(context.userId);
    return { available: g.allowed };
  });

type LinkInput = { kind: "collector" } | { kind: "card"; purchaseId: string };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A signed "Save to Google Wallet" link for the customer's collector card or one of their cards. */
export const walletLink = createServerFn({ method: "POST" })
  .middleware([attachSupabaseAuth, requireSupabaseAuth])
  .inputValidator((d: unknown): LinkInput => {
    const x = (d ?? {}) as Record<string, unknown>;
    if (x.kind === "collector") return { kind: "collector" };
    if (x.kind === "card" && typeof x.purchaseId === "string" && UUID.test(x.purchaseId))
      return { kind: "card", purchaseId: x.purchaseId };
    throw new Error("Bad request.");
  })
  .handler(async ({ data, context }): Promise<{ url: string }> => {
    const { supabase, userId } = context;
    const g = await gate(userId);
    if (!g.allowed) throw new Error("Google Wallet isn't available yet.");

    // The customer's own profile, through their own session.
    const { data: profile } = await supabase
      .from("profiles")
      .select("handle, club, collector_number, vault_public")
      .eq("user_id", userId)
      .maybeSingle();
    if (!profile) throw new Error("Make your collector card first.");

    // At most PER_HOUR links an hour per customer.
    const hourAgo = new Date(Date.now() - 3600_000).toISOString();
    const { count } = await supabaseAdmin
      .from("wallet_pass_requests")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .gte("created_at", hourAgo);
    if ((count ?? 0) >= PER_HOUR)
      throw new Error("That's a lot of passes for one hour. Give it a while and try again.");
    // The log is only for this limit: anything older than a day goes, whoever it belongs to.
    await supabaseAdmin
      .from("wallet_pass_requests")
      .delete()
      .lt("created_at", new Date(Date.now() - 86_400_000).toISOString());
    await supabaseAdmin.from("wallet_pass_requests").insert({ user_id: userId, kind: data.kind });

    let pass;
    if (data.kind === "collector") {
      const [{ count: owned }, levels] = await Promise.all([
        supabase
          .from("purchases")
          .select("id", { count: "exact", head: true })
          .eq("user_id", userId),
        supabaseAdmin.from("site_settings").select("value").eq("key", "levels").maybeSingle(),
      ]);
      const list = levels.data ? cleanLevels(levels.data.value) : DEFAULT_LEVELS;
      pass = collectorPass({
        issuerId: g.issuerId,
        siteUrl: SITE_URL,
        handle: profile.handle,
        collectorNumber: profile.collector_number,
        level: levelFor(list, owned ?? 0).current?.name ?? null,
        club: profile.club,
        vaultPublic: profile.vault_public,
      });
    } else {
      // Only a purchase that belongs to this customer: RLS and the explicit user_id check.
      const { data: purchase } = await supabase
        .from("purchases")
        .select("card_id, cert_code, purchased_at")
        .eq("id", data.purchaseId)
        .eq("user_id", userId)
        .maybeSingle();
      if (!purchase) throw new Error("That card isn't in your collection.");
      const { data: card } = await supabaseAdmin
        .from("cards")
        .select("title, card_number, image_url")
        .eq("id", purchase.card_id)
        .maybeSingle();
      pass = cardPass({
        issuerId: g.issuerId,
        siteUrl: SITE_URL,
        certCode: purchase.cert_code,
        title: card ? displayTitle(card.title) : "A card from the shop",
        cardNumber: card?.card_number ?? null,
        imageUrl: card?.image_url ?? null,
        since: new Date(purchase.purchased_at).toLocaleDateString("en-GB", {
          day: "numeric",
          month: "short",
          year: "numeric",
        }),
      });
    }

    try {
      return { url: await saveLink(g.sa, pass, SITE_URL) };
    } catch (e) {
      // The detail stays in the server log; the customer gets a plain message.
      console.error("google-wallet", e instanceof WalletError ? `${e.step} ${e.status}` : e);
      throw new Error("Google Wallet didn't take it. Try again in a minute.");
    }
  });
