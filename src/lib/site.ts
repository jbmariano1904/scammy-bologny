/** Endereço público do site: canonical, og:url, sitemap, robots e imagens OG partem daqui. */
export const SITE_URL = "https://scammycollectors.com";

/**
 * Mystery Packs no site público: navbar, rodapé, pesquisa, listagens, rota, fichas e sitemap.
 * A false, a rota e as fichas redirecionam para a homepage; o admin mostra-os sempre.
 */
export const SHOW_MYSTERY_PACKS = false;

/** A categoria aparece no site público? Hoje só os mystery packs podem estar escondidos. */
export const isPublicCategory = (category: string) =>
  SHOW_MYSTERY_PACKS || category !== "mystery-packs";
