import { queryOptions, useQuery } from "@tanstack/react-query";
import { purgeMyCollection } from "@/lib/collection";
import { removeMyCollectorImages } from "@/lib/collectorWallet";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { SITE_URL } from "@/lib/site";
import { setBundle } from "@/lib/bundle";

/**
 * Collector accounts (Pedido 16). The admin's /auth stays separate: anyone signed in through
 * /account is a customer there, admin or not.
 */
export type Collects = "football" | "tcg" | "both";
export type Profile = {
  user_id: string;
  handle: string;
  club: string | null;
  collects: Collects;
  looking_for: string | null;
  collector_number: number;
  vault_public: boolean;
  /** A logo an admin put in the middle of the card (path in community-photos), or null. */
  center_logo: string | null;
  /** Optional name shown big on the card, with the @handle under it. */
  display_name: string | null;
  /** A level an admin gave by hand (by name); null = automatic, from purchases. */
  level_override: string | null;
  /** Pedido 25: the picture of this card for the Wallet pass, and what it was drawn from. */
  wallet_image_url?: string | null;
  wallet_image_key?: string | null;
  /** Pedido 25: "Show my badges on my public card" — off by default. */
  badges_public?: boolean;
  created_at: string;
};

export const PASSWORD_MIN = 8;

/**
 * Where links in auth emails come back to. The live domain, or the preview the visitor is on;
 * local development falls back to the live domain (localhost isn't an allowed redirect).
 */
export function accountUrl(path: string): string {
  if (typeof window === "undefined") return `${SITE_URL}${path}`;
  const local = ["localhost", "127.0.0.1"].includes(window.location.hostname);
  return `${local ? SITE_URL : window.location.origin}${path}`;
}

export const profileQueryOptions = (userId: string | undefined) =>
  queryOptions({
    queryKey: ["profile", userId ?? "none"],
    enabled: !!userId,
    queryFn: async (): Promise<Profile | null> => {
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("user_id", userId!)
        .maybeSingle();
      // No table yet, or no profile: both mean "no collector card".
      if (error) return null;
      return (data as Profile | null) ?? null;
    },
  });

/** The signed-in user and their profile (null until they make their collector card). */
export function useAccount() {
  const auth = useAuth();
  const { data: profile, isLoading } = useQuery(profileQueryOptions(auth.user?.id));
  return { ...auth, profile: profile ?? null, profileLoading: !!auth.user && isLoading };
}

/** Auth's own wording for the common failures, turned into the shop's. */
export function friendlyAuthError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("signups not allowed") || m.includes("signup is disabled")) {
    return "Accounts aren't open yet. Check back soon.";
  }
  if (m.includes("invalid login credentials")) return "That email and password don't match.";
  if (m.includes("email not confirmed")) {
    return "Confirm your email first — the link is in your inbox.";
  }
  if (m.includes("already registered") || m.includes("already been registered")) {
    return "There's already an account with that email. Sign in instead.";
  }
  if (m.includes("rate limit") || m.includes("too many")) {
    return "Too many tries. Give it a few minutes.";
  }
  return message;
}

/** Deletes the login and the profile; purchases stay with the shop, unlinked. */
/** The photos of the collection cards couldn't be removed, so the account was left as it was. */
export class PhotoCleanupError extends Error {
  constructor() {
    super("photo-cleanup");
  }
}

export async function deleteMyAccount(): Promise<void> {
  // The photos of the cards from their own collection go first: the database can't delete files.
  // If that fails, nothing else happens — the account stays.
  const { data } = await supabase.auth.getUser();
  if (data.user) {
    try {
      await purgeMyCollection(data.user.id);
      await removeMyCollectorImages(data.user.id);
    } catch {
      throw new PhotoCleanupError();
    }
  }
  const { error } = await supabase.rpc("delete_my_account");
  if (error) throw new Error(error.message);
  await signOutAndClear();
}

/**
 * What belongs to the signed-in person in this browser: the bundle (and which account filled it).
 * The other scammy:* keys aren't theirs — the vote code and the form timer belong to the browser.
 */
const BUNDLE_OWNER = "scammy:bundle-owner";

export function clearPersonalData() {
  setBundle([]);
  try {
    localStorage.removeItem(BUNDLE_OWNER);
  } catch {
    // storage blocked: nothing was kept either
  }
}

/** The one way to sign out: clear what's theirs first, then end the session. */
export async function signOutAndClear() {
  clearPersonalData();
  await supabase.auth.signOut();
}

/**
 * Mounted once, at the root. Signed out anywhere (another tab, another device, an expired
 * session): clear. Signed in: a bundle filled under a different account starts empty; a guest's
 * bundle (no owner) stays and becomes this account's.
 */
export function watchSession(): () => void {
  const { data } = supabase.auth.onAuthStateChange((event, session) => {
    if (event === "SIGNED_OUT") return clearPersonalData();
    const id = session?.user?.id;
    if (!id) return;
    try {
      const owner = localStorage.getItem(BUNDLE_OWNER);
      if (owner && owner !== id) setBundle([]);
      localStorage.setItem(BUNDLE_OWNER, id);
    } catch {
      // storage blocked: no bundle kept either
    }
  });
  return () => data.subscription.unsubscribe();
}
