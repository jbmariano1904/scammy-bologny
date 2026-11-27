import { ASPECT_MAX, ASPECT_MIN } from "./cardFormats.ts";

/**
 * Pedido 29: the scanner leaves a fully transparent margin around the card (12 px on a
 * 924 x 1284 scan), which shows as a black frame everywhere. This finds the card inside the
 * photo so the uploader, the 3D scenes and the "Trim photo borders" tool can drop that margin.
 *
 * Only transparency is ever cut: the box is the bounding box of the pixels with alpha >= 250, so
 * no opaque pixel — black border or not — is ever outside it. Rounded corners need nothing
 * special: the straight edges are opaque, so the box is still the card's rectangle, and the
 * semi-transparent corners inside it stay as they are.
 */

export type Box = { x: number; y: number; width: number; height: number };
/** RGBA of a rectangle, row by row (the shape of ImageData.data). */
export type ReadRect = (x: number, y: number, width: number, height: number) => ArrayLike<number>;

const OPAQUE = 250;
/** Less than this cut on every side: not a margin, the photo stays as it is. */
const MIN_CUT = 2;
/** Lines read at a time from each side: margins are a few px, so usually one read per side. */
const CHUNK = 32;
/** Rows sampled inside the box to check it really is mostly card. */
const SAMPLE_ROWS = 33;

/**
 * The card's box, at the photo's own resolution, or null when there's nothing to trim (no
 * margin, an opaque photo, a JPEG) or the result would be odd (then with a warning). Reads from
 * the outside in, so only the margins and a few sample rows are ever looked at, and the result is
 * exactly that of checking every pixel.
 */
export function findOpaqueBox(
  width: number,
  height: number,
  read: ReadRect,
  warn: (message: string) => void = console.warn,
): Box | null {
  if (!width || !height) return null;
  const rowOpaque = (d: ArrayLike<number>, w: number, row: number) => {
    for (let x = 0, i = row * w * 4 + 3; x < w; x++, i += 4) if (d[i] >= OPAQUE) return true;
    return false;
  };
  const colOpaque = (d: ArrayLike<number>, w: number, h: number, col: number) => {
    for (let y = 0, i = col * 4 + 3; y < h; y++, i += w * 4) if (d[i] >= OPAQUE) return true;
    return false;
  };

  let top = -1;
  for (let start = 0; start < height && top < 0; start += CHUNK) {
    const k = Math.min(CHUNK, height - start);
    const d = read(0, start, width, k);
    for (let j = 0; j < k; j++)
      if (rowOpaque(d, width, j)) {
        top = start + j;
        break;
      }
  }
  if (top < 0) {
    warn("Photo is fully transparent: left as it is");
    return null;
  }
  let bottom = top;
  for (let end = height; end > top && bottom === top; end -= CHUNK) {
    const start = Math.max(top, end - CHUNK);
    const d = read(0, start, width, end - start);
    for (let j = end - start - 1; j >= 0; j--)
      if (rowOpaque(d, width, j)) {
        bottom = start + j;
        break;
      }
  }
  const rows = bottom - top + 1;
  let left = -1;
  for (let start = 0; start < width && left < 0; start += CHUNK) {
    const k = Math.min(CHUNK, width - start);
    const d = read(start, top, k, rows);
    for (let j = 0; j < k; j++)
      if (colOpaque(d, k, rows, j)) {
        left = start + j;
        break;
      }
  }
  let right = left;
  for (let end = width; end > left && right === left; end -= CHUNK) {
    const start = Math.max(left, end - CHUNK);
    const k = end - start;
    const d = read(start, top, k, rows);
    for (let j = k - 1; j >= 0; j--)
      if (colOpaque(d, k, rows, j)) {
        right = start + j;
        break;
      }
  }

  const box = { x: left, y: top, width: right - left + 1, height: rows };
  if (Math.max(left, top, width - 1 - right, height - 1 - bottom) < MIN_CUT) return null;

  const odd = (why: string) => {
    warn(`Transparent border not removed: ${why}`);
    return null;
  };
  if (box.width * box.height < (width * height) / 2)
    return odd("the card would be under half the photo");
  const aspect = box.width / box.height;
  if (aspect < ASPECT_MIN || aspect > ASPECT_MAX)
    return odd(`odd proportion (${aspect.toFixed(2)})`);
  let opaque = 0;
  for (let s = 0; s < SAMPLE_ROWS; s++) {
    const y = top + Math.round(((rows - 1) * s) / (SAMPLE_ROWS - 1));
    const d = read(left, y, box.width, 1);
    for (let i = 3; i < d.length; i += 4) if (d[i] >= OPAQUE) opaque++;
  }
  if (opaque < (SAMPLE_ROWS * box.width) / 2) return odd("the photo is mostly transparent");
  return box;
}

type Source = HTMLImageElement | HTMLCanvasElement | ImageBitmap;
const sizeOf = (s: Source) =>
  s instanceof HTMLImageElement
    ? { width: s.naturalWidth, height: s.naturalHeight }
    : { width: s.width, height: s.height };

/**
 * findOpaqueBox for an image or canvas in the browser. Each read draws just that rectangle on a
 * small canvas, so a 3200 px photo never needs a full-size copy (phones, the vault).
 */
export function opaqueArea(source: Source, warn?: (message: string) => void): Box | null {
  const { width, height } = sizeOf(source);
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  const read: ReadRect = (x, y, w, h) => {
    canvas.width = w; // also clears it
    canvas.height = h;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(source, x, y, w, h, 0, 0, w, h);
    return ctx.getImageData(0, 0, w, h).data;
  };
  try {
    return findOpaqueBox(width, height, read, warn);
  } catch {
    return null; // a tainted (non-CORS) image can't be read: drawn as it is
  }
}

/** The card's box, or the whole photo when there's nothing to trim. */
export function cardArea(source: Source, warn?: (message: string) => void): Box {
  return opaqueArea(source, warn) ?? { x: 0, y: 0, ...sizeOf(source) };
}

/** "12 px", or "12–14 px" when the sides differ: what the admin note says was removed. */
export function trimLabel(box: Box, width: number, height: number): string {
  const cuts = [box.x, box.y, width - box.x - box.width, height - box.y - box.height];
  const lo = Math.min(...cuts);
  const hi = Math.max(...cuts);
  return lo === hi ? `${hi} px` : `${lo}–${hi} px`;
}
