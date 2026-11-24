import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { attachSupabaseAuth } from "@/integrations/supabase/auth-attacher";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { DEFAULT_LEVELS, cleanLevels, collectorLevel } from "@/lib/levels";
import { displayTitle } from "@/lib/cards";
import { SITE_URL } from "@/lib/site";
import {
  WalletError,
  cardHero,
  cardObjectId,
  cardPass,
  collectorCardImage,
  collectorObjectId,
  patchCardHero,
  checkGoogleAuth,
  cleanIssuerId,
  collectorPass,
  readServiceAccount,
  saveLink,
} from "@/lib/googleWalletCore";

/**
 * "Add to Google Wallet" (Pedido 18). Server functions only: the service account key lives in
 * the server secrets (GOOGLE_WALLET_SERVICE_ACCOUNT_KEY, GOOGLE_WALLET_ISSUER_ID) and never
 * leaves the server. Everything else is read with the customer's own session (RLS) — the
 * profile, the purchase, their admin role, the settings — so nobody can get someone else's pass
 * and the function doesn't need the service role key. While site_settings
 * shop.google_wallet_enabled is off, only admins get through.
 */
type Db = SupabaseClient<Database>;

const secrets = () => ({
  issuerRaw: process.env.GOOGLE_WALLET_ISSUER_ID,
  keyRaw: process.env.GOOGLE_WALLET_SERVICE_ACCOUNT_KEY,
});

async function isAdmin(db: Db, userId: string) {
  const { data } = await db
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .eq("role", "admin")
    .maybeSingle();
  return Boolean(data);
}

async function walletSwitchOn(db: Db) {
  const { data } = await db.from("site_settings").select("value").eq("key", "shop").maybeSingle();
  return (
    (data?.value as { google_wallet_enabled?: unknown } | null)?.google_wallet_enabled === true
  );
}

async function gate(db: Db, userId: string) {
  const { issuerRaw, keyRaw } = secrets();
  const issuerId = cleanIssuerId(issuerRaw);
  const sa = readServiceAccount(keyRaw);
  if (!issuerId || !sa) return { allowed: false as const };
  const [enabled, admin] = await Promise.all([walletSwitchOn(db), isAdmin(db, userId)]);
  return enabled || admin ? { allowed: true as const, issuerId, sa } : { allowed: false as const };
}

/** Whether to show the button to this customer. Says nothing else. */
export const walletStatus = createServerFn({ method: "GET" })
  .middleware([attachSupabaseAuth, requireSupabaseAuth])
  .handler(async ({ context }) => {
    try {
      const g = await gate(context.supabase, context.userId);
      return { available: g.allowed };
    } catch (e) {
      console.error("google-wallet status", e);
      return { available: false };
    }
  });

/**
 * Admins only: what the server can see, as yes/no answers — never a value. Shown in
 * Site content → Google Wallet → "Check setup".
 */
export const walletDiagnostics = createServerFn({ method: "GET" })
  .middleware([attachSupabaseAuth, requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    if (!(await isAdmin(supabase, userId))) throw new Error("Admins only.");
    const { issuerRaw, keyRaw } = secrets();
    const sa = readServiceAccount(keyRaw);
    let google: "ok" | "skipped" | string = "skipped";
    if (sa) {
      const status = await checkGoogleAuth(sa);
      google = status === 200 ? "ok" : `refused (${status})`;
    }
    return {
      issuerIdPresent: Boolean(issuerRaw?.trim()),
      issuerIdValid: Boolean(cleanIssuerId(issuerRaw)),
      keyPresent: Boolean(keyRaw?.trim()),
      keyReadable: Boolean(sa),
      google,
      admin: true,
      switchOn: await walletSwitchOn(supabase),
    };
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
    const g = await gate(supabase, userId);
    if (!g.allowed) throw new Error("Google Wallet isn't available yet.");

    // The customer's own profile, through their own session.
    const { data: profile } = await supabase
      .from("profiles")
      .select(
        "handle, display_name, club, collector_number, vault_public, level_override, center_logo, wallet_image_url",
      )
      .eq("user_id", userId)
      .maybeSingle();
    if (!profile) throw new Error("Make your collector card first.");

    // At most 20 links an hour per customer (wallet_note_request, in the database).
    const { data: withinLimit, error: limitError } = await supabase.rpc("wallet_note_request", {
      p_kind: data.kind,
    });
    if (limitError) throw new Error("Couldn't check the request. Try again.");
    if (!withinLimit)
      throw new Error("That's a lot of passes for one hour. Give it a while and try again.");

    let pass;
    if (data.kind === "collector") {
      const [{ count: owned }, levels] = await Promise.all([
        supabase
          .from("purchases")
          .select("id", { count: "exact", head: true })
          .eq("user_id", userId),
        supabase.from("site_settings").select("value").eq("key", "levels").maybeSingle(),
      ]);
      const list = levels.data ? cleanLevels(levels.data.value) : DEFAULT_LEVELS;
      pass = collectorPass({
        issuerId: g.issuerId,
        siteUrl: SITE_URL,
        handle: profile.handle,
        name: profile.display_name?.trim() || null,
        logoUrl: profile.center_logo
          ? supabase.storage.from("community-photos").getPublicUrl(profile.center_logo).data
              .publicUrl
          : null,
        cardImageUrl: collectorCardImage(
          profile.wallet_image_url,
          process.env.SUPABASE_URL,
          userId,
        ),
        collectorNumber: profile.collector_number,
        level: collectorLevel(list, owned ?? 0, profile.level_override).level.name,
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
      const { data: card } = await supabase
        .from("cards")
        .select("title, card_number, image_url, wallet_image_url")
        .eq("id", purchase.card_id)
        .maybeSingle();
      pass = cardPass({
        issuerId: g.issuerId,
        siteUrl: SITE_URL,
        certCode: purchase.cert_code,
        title: card ? displayTitle(card.title) : "A card from the shop",
        cardNumber: card?.card_number ?? null,
        imageUrl: card?.image_url ?? null,
        walletImageUrl: card?.wallet_image_url ?? null,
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

/**
 * Admins only (Pedido 23): after a card's Wallet image is made or changes, update the passes of
 * that card that customers already saved. Passes not saved yet are left alone. Read with the
 * admin's own session (RLS lets admins see every purchase).
 */
export const walletRefreshCard = createServerFn({ method: "POST" })
  .middleware([attachSupabaseAuth, requireSupabaseAuth])
  .inputValidator((d: unknown): { cardId: string } => {
    const id = (d as { cardId?: unknown } | null)?.cardId;
    if (typeof id === "string" && UUID.test(id)) return { cardId: id };
    throw new Error("Bad request.");
  })
  .handler(async ({ data, context }): Promise<{ updated: number }> => {
    const { supabase, userId } = context;
    if (!(await isAdmin(supabase, userId))) throw new Error("Admins only.");
    const { data: purchases } = await supabase
      .from("purchases")
      .select("cert_code")
      .eq("card_id", data.cardId);
    if (!purchases?.length) return { updated: 0 };
    const { issuerRaw, keyRaw } = secrets();
    const issuerId = cleanIssuerId(issuerRaw);
    const sa = readServiceAccount(keyRaw);
    if (!issuerId || !sa) return { updated: 0 };
    const { data: card } = await supabase
      .from("cards")
      .select("title, image_url, wallet_image_url")
      .eq("id", data.cardId)
      .maybeSingle();
    const hero = card ? cardHero(card.wallet_image_url, card.image_url) : null;
    if (!card || !hero) return { updated: 0 };
    let updated = 0;
    try {
      for (const p of purchases)
        if (
          await patchCardHero(
            sa,
            cardObjectId(issuerId, p.cert_code),
            hero,
            displayTitle(card.title),
          )
        )
          updated++;
    } catch (e) {
      console.error(
        "google-wallet refresh",
        e instanceof WalletError ? `${e.step} ${e.status}` : e,
      );
      throw new Error("Google Wallet didn't take the new image. Try again in a minute.");
    }
    return { updated };
  });

/**
 * Pedido 25: after a collector's card picture changes, the pass they already saved gets it too.
 * Their own pass only (their own profile, through their own session); the URL is checked to be
 * in wallet-images, in their own path. Not saved yet (404) or Wallet off for them: nothing.
 */
export const walletRefreshCollector = createServerFn({ method: "POST" })
  .middleware([attachSupabaseAuth, requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ updated: boolean }> => {
    const { supabase, userId } = context;
    const g = await gate(supabase, userId);
    if (!g.allowed) return { updated: false };
    const { data: profile } = await supabase
      .from("profiles")
      .select("handle, collector_number, wallet_image_url")
      .eq("user_id", userId)
      .maybeSingle();
    const hero = profile
      ? collectorCardImage(profile.wallet_image_url, process.env.SUPABASE_URL, userId)
      : null;
    if (!profile || !hero) return { updated: false };
    try {
      return {
        updated: await patchCardHero(
          g.sa,
          collectorObjectId(g.issuerId, profile.collector_number),
          hero,
          `@${profile.handle}`,
        ),
      };
    } catch (e) {
      console.error(
        "google-wallet collector refresh",
        e instanceof WalletError ? `${e.step} ${e.status}` : e,
      );
      throw new Error("Google Wallet didn't take the new picture. Try again in a minute.");
    }
  });
