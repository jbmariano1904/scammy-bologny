import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";

const SITE_URL = "https://scammycollectors.lovable.app";
const STATIC_ROUTES = ["", "/benfica", "/football", "/tcg", "/vinted", "/about", "/contact"];

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        const supabaseUrl = process.env.SUPABASE_URL ?? process.env.VITE_SUPABASE_URL;
        const supabaseKey =
          process.env.SUPABASE_PUBLISHABLE_KEY ?? process.env.VITE_SUPABASE_PUBLISHABLE_KEY;

        let cardEntries: { slug: string; updated_at: string }[] = [];
        if (supabaseUrl && supabaseKey) {
          try {
            const sb = createClient(supabaseUrl, supabaseKey);
            const { data } = await sb.from("cards").select("slug, updated_at, is_nfs");
            // Peças NFS são da coleção pessoal, não produtos à venda — não
            // entram no sitemap como se fossem compráveis.
            cardEntries = (data ?? []).filter((c) => !c.is_nfs);
          } catch {
            cardEntries = [];
          }
        }

        const today = new Date().toISOString().slice(0, 10);
        const urls = [
          ...STATIC_ROUTES.map(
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
