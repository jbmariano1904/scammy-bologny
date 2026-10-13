/**
 * Emblema de fundo por peça do vault. Resolução por ordem de prioridade:
 * 1. `vaultEmblemUrl` da própria carta, se estiver preenchido no admin.
 * 2. Mapa por clube/equipa (`VAULT_EMBLEM_BY_TEAM`), depois por coleção
 *    (`VAULT_EMBLEM_BY_COLLECTION`) — para não teres de preencher o campo
 *    carta a carta em coleções inteiras.
 * 3. Sem correspondência nenhuma: o monograma Scammy neutro.
 *
 * Para acrescentar uma entrada nova, junta a chave ao mapa certo — o valor
 * guardado em `team`/`collection` no Supabase tem de corresponder ao da chave
 * (sensível a maiúsculas/acentos), mas espaços nas extremidades são ignorados
 * via `.trim()` antes da procura. Ex.: uma coleção de Pokémon:
 *   VAULT_EMBLEM_BY_COLLECTION["Pokémon TCG"] = "/brand/pokemon.png";
 */

export const VAULT_EMBLEM_BY_TEAM: Record<string, string> = {
  "SL Benfica": "/brand/benfica.webp",
};

export const VAULT_EMBLEM_BY_COLLECTION: Record<string, string> = {
  // ex.: "Pokémon TCG": "/brand/pokemon.png",
};

export const VAULT_EMBLEM_DEFAULT = "/brand/scammy-mark.webp";

export function resolveVaultEmblem(card: {
  vaultEmblemUrl?: string | null;
  team?: string;
  collection?: string;
}): string {
  const custom = card.vaultEmblemUrl?.trim();
  if (custom) return custom;

  const team = card.team?.trim();
  const collection = card.collection?.trim();

  if (team && VAULT_EMBLEM_BY_TEAM[team]) return VAULT_EMBLEM_BY_TEAM[team];
  if (collection && VAULT_EMBLEM_BY_COLLECTION[collection]) {
    return VAULT_EMBLEM_BY_COLLECTION[collection];
  }

  return VAULT_EMBLEM_DEFAULT;
}
