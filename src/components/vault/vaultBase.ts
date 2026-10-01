/**
 * Base gradient of the vault page, under the blobs, glows and emblem. The intro overlay uses it
 * as its background too, so the letterbox bars around the video and the hand-off into the vault
 * are the same red. public/vault.mp4 fades to these exact values in its last second — if they
 * change, re-render the video's ending.
 */
export const VAULT_BASE_GRADIENT = "linear-gradient(180deg, #4d0f12 0%, #2a080b 48%, #150406 100%)";
