import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { SHOW_MYSTERY_PACKS, SITE_URL, isPublicCategory } from "@/lib/site";
const STATIC_ROUTES = [
  "",
  "/benfica",
  "/football",
  "/tcg",
  "/boxes-cases",
  "/mystery-packs",
  "/vault",
  "/sold",
  "/find-sell",
  "/appraise",
  "/pull-of-the-week",
  "/vinted",
  "/about",
  "/contact",
  "/privacy",
  "/terms",
].filter((p) => SHOW_MYSTERY_PACKS || p !== "/mystery-packs");

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        // import.meta.env.VITE_* is inlined at build time by Vite, so it's available in every
        // runtime the built worker ships to — unlike process.env, which on Cloudflare Workers
        // is not populated from Wrangler vars/secrets the way it is under Node, and silently
        // left this route with zero card entries in production. process.env is kept as a
        // fallback for local `vite dev`/Node SSR, mirroring integrations/supabase/client.ts.
        const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
        const supabaseKey =
          import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;

        let cardEntries: { slug: string; updated_at: string }[] = [];
        // /breaks only exists while the admin has switched it on.
        let breaksOn = false;
        if (supabaseUrl && supabaseKey) {
          try {
            const sb = createClient(supabaseUrl, supabaseKey);
            const { data } = await sb.from("cards").select("slug, updated_at, is_nfs, category");
            // Peças NFS são da coleção pessoal, não produtos à venda — não
            // entram no sitemap como se fossem compráveis. Categorias escondidas também não.
            cardEntries = (data ?? []).filter((c) => !c.is_nfs && isPublicCategory(c.category));
            const { data: shop } = await sb
              .from("site_settings")
              .select("value")
              .eq("key", "shop")
              .maybeSingle();
            breaksOn =
              (shop?.value as { breaks_enabled?: unknown } | null)?.breaks_enabled === true;
          } catch {
            cardEntries = [];
          }
        }

        const today = new Date().toISOString().slice(0, 10);
        const urls = [
          ...[...STATIC_ROUTES, ...(breaksOn ? ["/breaks"] : [])].map(
            (p) =>
              `<url><loc>${SITE_URL}${p}</loc><lastmod>${today}</lastmod><changefreq>weekly</changefreq></url>`,
          ),
          ...cardEntries.map(
            (c) =>
              `<url><loc>${SITE_URL}/card/${c.slug}</loc><lastmod>${c.updated_at.slice(0, 10)}</lastmod><changefreq>weekly</changefreq></url>`,
          ),
        ];

        const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join("\n")}
</urlset>`;
        return new Response(xml, {
          headers: {
            "Content-Type": "application/xml; charset=utf-8",
            "Cache-Control": "public, max-age=3600",
          },
        });
      },
    },
  },
});
