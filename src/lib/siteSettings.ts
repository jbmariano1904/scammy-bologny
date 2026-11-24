import { queryOptions, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { cleanLevels, DEFAULT_LEVELS, type Level } from "@/lib/levels";

/**
 * Editable site content (Phase 6). Every block has a default here, so /about, /contact and
 * /vinted render correctly before the migration is applied or while a key is still missing
 * from site_settings — the admin only overrides what it has actually been given.
 *
 * Reputation numbers default to empty on purpose: Vinted has no public API and scraping it
 * breaks their terms, so they are typed in by hand and render as "—" until they are.
 */

export type VintedSettings = {
  handle: string;
  location: string;
  since: string;
  url: string;
  logo_url: string;
  rating: string;
  reviews_count: string;
  sales: string;
  positive: string;
  dispatch: string;
};

export type ContactSettings = {
  instagram: string;
  instagram_url: string;
  vinted_handle: string;
  email: string;
  instagram_reply: string;
  vinted_reply: string;
  email_reply: string;
};

export type AboutSettings = {
  eyebrow: string;
  lead: string;
  numbers: { n: string; k: string }[];
  timeline: { y: string; h: string; p: string }[];
  /** The four rules. `no` is the struck-through "what we don't do" line. */
  rules: { n: string; h: string; no: string; p: string }[];
  /** The personal-collection blocks. */
  pc: { n: string; h: string; p: string }[];
  /**
   * Small shout-out to another shop at the end of /about. Links only — no embeds, scripts or
   * images from their side, so the page never loads anything from them. The admin only accepts
   * https:// URLs and the page skips any link that isn't one.
   */
  shoutout: { title: string; text: string; links: { label: string; url: string }[] };
};

export type TrustSettings = { claims: string[] };

/**
 * Identity and retention shown on /privacy and /terms. Empty by default on purpose: these are
 * legal facts about the business and must be typed in by the owner, never made up. While a
 * field is empty its line is left off the page and admins see a notice listing what's missing.
 */
export type LegalSettings = {
  legal_name: string;
  nif: string;
  address: string;
  /** How long contact-form messages are kept, in words, e.g. "12 months after the last reply". */
  message_retention: string;
  /** Competent consumer dispute-resolution (RAL) entity named on /terms. Confirm before filling. */
  ral_entity: string;
};

export const DEFAULT_VINTED: VintedSettings = {
  handle: "scammycollectors",
  location: "Portugal",
  since: "2024",
  url: "https://www.vinted.pt/member/281605045",
  logo_url: "",
  rating: "5.0",
  reviews_count: "",
  sales: "",
  positive: "",
  dispatch: "Fast",
};

export const DEFAULT_CONTACT: ContactSettings = {
  instagram: "@scammycollectors",
  instagram_url: "https://instagram.com/scammycollectors",
  vinted_handle: "scammycollectors",
  email: "scammycollectors@gmail.com",
  instagram_reply: "Usually same day",
  vinted_reply: "Usually same day",
  email_reply: "As fast as we can",
};

export const DEFAULT_ABOUT: AboutSettings = {
  eyebrow: "Who we are",
  lead: "It started at a card show in 2023 and became official over a Merlin 23/24 blaster, opened between friends. Out came a Garnacho rookie auto, blue, numbered to 75 — it came back from PSA a 9, and it's still the piece that set the tone for everything here.",
  numbers: [
    { n: "2023", k: "First card show" },
    { n: "100%", k: "Shot front and back" },
    { n: "1/1", k: "Best pull to date" },
    { n: "PSA 9", k: "The one that started it" },
  ],
  timeline: [
    {
      y: "2023",
      h: "First card show",
      p: "We walked in as buyers and left hooked. It became official with a Merlin 23/24 blaster break — the Garnacho rookie auto /75 that came back PSA 9.",
    },
    {
      y: "2024",
      h: "Instagram, Vinted, and the other side of the table",
      p: "We opened the shop and stood behind a table at a card show for the first time. Selling to collectors face to face changed how we describe a card.",
    },
    {
      y: "2026",
      h: "The site",
      p: "A proper catalogue, sorted by player and set, with a full write-up on every piece and the Vault for the ones worth staring at.",
    },
    {
      y: "Next",
      h: "Breaks, then checkout",
      p: "Live breaks first — it's the part we enjoy most — and after that, buying straight from this site.",
    },
  ],
  rules: [
    {
      n: "01",
      h: "Real photography",
      no: "Stock photos",
      p: "The card you see is the card you get. Front and back, lit so the surface shows what it has to show.",
    },
    {
      n: "02",
      h: "Full description",
      no: '"Everything\'s mint"',
      p: "Set, parallel, numbering, condition, and anything worth flagging. If a corner is touched, it's written down.",
    },
    {
      n: "03",
      h: "Packed like it's ours",
      no: "Envelope and a prayer",
      p: "Sleeve, toploader, team bag and a rigid box. Graded cards travel in their own case, braced. This is the part we obsess over.",
    },
    {
      n: "04",
      h: "We collect what we sell",
      no: "Faceless reselling",
      p: "Benfica and the Minnesota Vikings live in our own PC. We break, we chase, we keep some — so we know what a card is worth holding.",
    },
  ],
  pc: [
    {
      n: "Club",
      h: "SL Benfica",
      p: "From Eusébio to whatever comes out of Seixal next. The heart of the personal collection and the reason the Vault exists.",
    },
    {
      n: "NFL",
      h: "Minnesota Vikings",
      p: "Purple on the other side of the shelf. Rookies, autos, and the patience that comes with supporting them.",
    },
    {
      n: "Best pull",
      h: "Dean Huijsen 1/1",
      p: "Los Blancos set. One in the world, pulled in a break. Nothing has topped it yet.",
    },
    {
      n: "Runner-up",
      h: "Ronaldo /10",
      p: "Topps Reverence, numbered to ten. The kind of card you check twice because you don't believe it.",
    },
  ],
  shoutout: {
    title: "LV Sports Cards",
    text: "A Portuguese card shop doing sealed product and live group breaks on Twitch. If you're into the hobby, go say hi.",
    links: [
      { label: "Website", url: "https://www.lv-sportscards.com/" },
      { label: "Instagram", url: "https://www.instagram.com/lvsportscards23" },
      { label: "Twitch", url: "https://www.twitch.tv/lvsportscards" },
      { label: "YouTube", url: "https://www.youtube.com/@lvsportscards23" },
    ],
  },
};

/**
 * Shop-wide switches. `show_sold_prices`: whether /sold shows what each card sold for.
 * `offer_min_pct`: the lowest offer taken, as a share of the price.
 * `bundle_*`: the bundle discount — off by default; when on, a bundle of at least
 * `bundle_min_cards` shows its price `bundle_discount_pct`% under the lot total.
 * `breaks_enabled`: the break room (/breaks) — off by default; while off there's no page,
 * no link and no sitemap entry, and the database functions return nothing.
 * `google_wallet_enabled`: "Add to Google Wallet" for every customer — off by default; while
 * off only admins see the button, and the server function turns everyone else away.
 */
export type ShopSettings = {
  show_sold_prices: boolean;
  offer_min_pct: number;
  bundle_discount_enabled: boolean;
  bundle_min_cards: number;
  bundle_discount_pct: number;
  breaks_enabled: boolean;
  google_wallet_enabled: boolean;
  /** Pedido 25: 10% welcome discount at the card-show table. On by default. */
  welcome_discount_enabled: boolean;
  /** "Not included: …" — up to 80 characters; empty hides the line. */
  welcome_discount_exclusions: string;
};

export const DEFAULT_SHOP: ShopSettings = {
  show_sold_prices: false,
  offer_min_pct: 70,
  bundle_discount_enabled: false,
  bundle_min_cards: 3,
  bundle_discount_pct: 10,
  breaks_enabled: false,
  google_wallet_enabled: false,
  welcome_discount_enabled: true,
  welcome_discount_exclusions: "Prestianni and Enchanted cards",
};

export const DEFAULT_TRUST: TrustSettings = {
  claims: ["Verified by hand", "Front & back photographed", "Tracked shipping", "Buyer protection"],
};

export const DEFAULT_LEGAL: LegalSettings = {
  legal_name: "",
  nif: "",
  address: "",
  message_retention: "",
  ral_entity: "",
};

export type SiteSettings = {
  vinted: VintedSettings;
  contact: ContactSettings;
  about: AboutSettings;
  trust: TrustSettings;
  legal: LegalSettings;
  shop: ShopSettings;
  /** Collector levels (Pedido 16). */
  levels: Level[];
};

const DEFAULTS: SiteSettings = {
  vinted: DEFAULT_VINTED,
  contact: DEFAULT_CONTACT,
  about: DEFAULT_ABOUT,
  trust: DEFAULT_TRUST,
  legal: DEFAULT_LEGAL,
  shop: DEFAULT_SHOP,
  levels: DEFAULT_LEVELS,
};

async function fetchSiteSettings(): Promise<SiteSettings> {
  const { data, error } = await supabase.from("site_settings").select("key, value");
  // Missing table (migration not applied yet) or any read failure falls back to the defaults
  // rather than blanking the pages.
  if (error) return DEFAULTS;

  const rows = (data ?? []) as { key: string; value: Record<string, unknown> }[];
  const byKey = new Map(rows.map((r) => [r.key, r.value]));
  return {
    vinted: { ...DEFAULTS.vinted, ...(byKey.get("vinted") ?? {}) },
    contact: { ...DEFAULTS.contact, ...(byKey.get("contact") ?? {}) },
    about: { ...DEFAULTS.about, ...(byKey.get("about") ?? {}) },
    trust: { ...DEFAULTS.trust, ...(byKey.get("trust") ?? {}) },
    legal: { ...DEFAULTS.legal, ...(byKey.get("legal") ?? {}) },
    shop: { ...DEFAULTS.shop, ...(byKey.get("shop") ?? {}) },
    levels: byKey.has("levels") ? cleanLevels(byKey.get("levels")) : DEFAULT_LEVELS,
  };
}

export const siteSettingsQueryOptions = () =>
  queryOptions({
    queryKey: ["site-settings"],
    queryFn: fetchSiteSettings,
  });

/**
 * Settings for components outside a route loader (navbar, footer, CTAs). The root route loads
 * them, so SSR already has the admin's values; the defaults only show if that read failed.
 */
export function useSiteSettings(): SiteSettings {
  const { data } = useQuery(siteSettingsQueryOptions());
  return data ?? DEFAULTS;
}

export async function saveSiteSetting(key: string, value: unknown) {
  const { error } = await supabase
    .from("site_settings")
    .upsert({ key, value } as never, { onConflict: "key" });
  if (error) throw error;
}
