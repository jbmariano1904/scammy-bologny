import { displayTitle } from "@/lib/cards";
import { SITE_URL } from "@/lib/site";
import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";

// Returns an SVG (image/svg+xml) with the card image + price + title overlay.
// Used for Open Graph / Twitter Card previews on /card/:slug pages.
// SVG keeps us off native image libraries which aren't available in the Worker runtime.

export const Route = createFileRoute("/og/card/$slug")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const supabaseUrl = process.env.SUPABASE_URL ?? process.env.VITE_SUPABASE_URL;
        const supabaseKey =
          process.env.SUPABASE_PUBLISHABLE_KEY ?? process.env.VITE_SUPABASE_PUBLISHABLE_KEY;

        if (!supabaseUrl || !supabaseKey) {
          return new Response("Config error", { status: 500 });
        }

        // strip optional trailing .png so /og/card/foo and /og/card/foo.png both work
        const slug = params.slug.replace(/\.png$/i, "").replace(/\.svg$/i, "");

        const sb = createClient(supabaseUrl, supabaseKey);
        const { data: card } = await sb
          .from("cards")
          .select("title, price, image_url, team, rarity")
          .eq("slug", slug)
          .maybeSingle();

        if (!card) return new Response("Not found", { status: 404 });

        const title = escapeXml(truncate(displayTitle(card.title), 60));
        const team = escapeXml(truncate(card.team || "", 40));
        const rarity = escapeXml(card.rarity || "");
        const price = `€${card.price}`;
        const imgUrl = escapeXml(card.image_url || "");

        const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0a0505"/>
      <stop offset="100%" stop-color="#1a0a0a"/>
    </linearGradient>
    <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
      <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#ff2a3a" stroke-opacity="0.08" stroke-width="1"/>
    </pattern>
    <clipPath id="cardClip">
      <rect x="60" y="65" width="375" height="500" rx="16"/>
    </clipPath>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <rect width="1200" height="630" fill="url(#grid)"/>
  <image href="${imgUrl}" x="60" y="65" width="375" height="500" preserveAspectRatio="xMidYMid slice" clip-path="url(#cardClip)"/>
  <rect x="60" y="65" width="375" height="500" rx="16" fill="none" stroke="#ff2a3a" stroke-width="2" stroke-opacity="0.6"/>

  <text x="490" y="120" font-family="Archivo, Arial Black, sans-serif" font-size="18" font-weight="700" fill="#ff2a3a" letter-spacing="4">SCAMMY COLLECTORS</text>
  <text x="490" y="155" font-family="Space Grotesk, Arial, sans-serif" font-size="20" fill="#999" letter-spacing="2">${team.toUpperCase()}</text>

  <text x="490" y="240" font-family="Archivo, Arial Black, sans-serif" font-size="56" font-weight="900" fill="#fff">
    <tspan x="490" dy="0">${escapeXml(wrapLine(displayTitle(card.title), 22, 0))}</tspan>
    <tspan x="490" dy="64">${escapeXml(wrapLine(displayTitle(card.title), 22, 1))}</tspan>
  </text>

  <rect x="490" y="395" width="320" height="80" rx="12" fill="none" stroke="#ff2a3a" stroke-width="2"/>
  <text x="510" y="430" font-family="Space Grotesk, Arial, sans-serif" font-size="14" fill="#999" letter-spacing="3">PRICE</text>
  <text x="510" y="465" font-family="JetBrains Mono, Courier New, monospace" font-size="36" font-weight="700" fill="#ff2a3a">${price}</text>

  ${
    rarity
      ? `<rect x="830" y="395" width="180" height="36" rx="6" fill="#ff2a3a"/>
  <text x="920" y="420" font-family="Space Grotesk, Arial, sans-serif" font-size="14" font-weight="700" fill="#fff" text-anchor="middle" letter-spacing="2">${rarity.toUpperCase()}</text>`
      : ""
  }

  <text x="490" y="555" font-family="Space Grotesk, Arial, sans-serif" font-size="18" fill="#888">${SITE_URL.replace("https://", "")}</text>
</svg>`;

        return new Response(svg, {
          headers: {
            "Content-Type": "image/svg+xml; charset=utf-8",
            "Cache-Control": "public, max-age=3600, s-maxage=86400",
          },
        });
      },
    },
  },
});

function escapeXml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function truncate(s: string, n: number): string {
  return s.length > n ? s.slice(0, n - 1) + "…" : s;
}

function wrapLine(s: string, maxChars: number, line: number): string {
  if (s.length <= maxChars) return line === 0 ? s : "";
  const breakAt = s.lastIndexOf(" ", maxChars);
  const cut = breakAt > 0 ? breakAt : maxChars;
  if (line === 0) return s.slice(0, cut);
  return truncate(s.slice(cut + 1), maxChars);
}
