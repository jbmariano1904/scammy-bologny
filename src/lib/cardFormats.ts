/**
 * The only place a card-format number lives. Adding a format = adding an entry to CARD_FORMATS
 * (plus the value in the `cards_card_format_check` constraint).
 *
 * depthRatio and cornerRadius are fractions of the piece's width (its short edge), so they hold
 * whatever size the vault draws it at. expectedAspect (width / height) only drives the admin
 * upload warning. artRegion is where the card sits inside the photo, in % of the image.
 */
export type CardFormatSpec = {
  label: string;
  depthRatio: number;
  cornerRadius: number;
  expectedAspect: number;
  artRegion?: { x0: number; x1: number; y0: number; y1: number };
  provisional?: boolean;
};

export const CARD_FORMATS = {
  // The vault's original card: 0.018 deep and 0.022 corner radius at 2.66 wide.
  raw: {
    label: "Raw card",
    depthRatio: 0.018 / 2.66,
    cornerRadius: 0.022 / 2.66,
    expectedAspect: 5 / 7,
  },
  // PROVISIONAL. Sources disagree by up to 6 mm on slab thickness (6.25 mm / 80.5 mm used here).
  // artRegion was measured on one PSA slab only — BGS, SGC and CGC have different labels and
  // frames. To be re-measured on a real slab with a ruler.
  slab: {
    label: "Slab",
    depthRatio: 6.25 / 80.5,
    cornerRadius: 3 / 80.5,
    expectedAspect: 3 / 5,
    artRegion: { x0: 11, x1: 88.5, y0: 27, y1: 91.5 },
    provisional: true,
  },
} satisfies Record<string, CardFormatSpec>;

export type CardFormat = keyof typeof CARD_FORMATS;

export function cardFormatSpec(format: string | null | undefined): CardFormatSpec {
  return CARD_FORMATS[format as CardFormat] ?? CARD_FORMATS.raw;
}

/** Uploads are downscaled in the browser so their long edge never exceeds this. */
export const MAX_LONG_EDGE = 3200;
/** Listing thumbnails, stored next to the original as `<name>.w800.webp`. */
export const THUMB_LONG_EDGE = 800;
/** Below this long edge the photo softens in the dive — warn, don't block. */
export const LOW_RES_LONG_EDGE = 1600;
/** Width/height outside this range is clamped by the vault mesh. */
export const ASPECT_MIN = 0.4;
export const ASPECT_MAX = 2.5;

/**
 * Pedido 28: a back printed the other way round (landscape back on a portrait front, or the
 * reverse) turns 90° on the 3D card (vault and .glb), like a real card does when you flip it.
 * Swap the sign if those backs come out upside down.
 */
export const BACK_TURN = Math.PI / 2;

/** One portrait and the other landscape; within 5% of square counts as either side. */
export function isOtherSide(backAspect: number, faceAspect: number): boolean {
  const side = (a: number) => (a > 1.05 ? 1 : a < 1 / 1.05 ? -1 : 0);
  return side(backAspect) * side(faceAspect) === -1;
}
