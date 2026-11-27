import { ASPECT_MAX, ASPECT_MIN } from "./cardFormats.ts";
import { warpPixels, type Pt, type Quad } from "./cardCrop.ts";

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

/** "12 px", or "12–14 px" when the sides differ: what the admin note says was removed. */
export function trimLabel(box: Box, width: number, height: number): string {
  const cuts = [box.x, box.y, width - box.x - box.width, height - box.y - box.height];
  const lo = Math.min(...cuts);
  const hi = Math.max(...cuts);
  return lo === hi ? `${hi} px` : `${lo}–${hi} px`;
}

/* -------------------------------------------------------------------------------------------
 * Pedido 30: what the transparent trim leaves behind. Some scans have the scanner's own bed in
 * the photo (an opaque dark-grey wedge along an edge, because the card lay crooked) and some a
 * thin shadow along the top and left. Both are found from the edges inwards; the card's own
 * black or grey (Chrome Black, Black Lazer, the Road to Berlin stone) is never taken for them.
 * ----------------------------------------------------------------------------------------- */

export type Pixels = { data: ArrayLike<number>; width: number; height: number };

/** Scanner bed: transparent, or dark grey with no colour (never near-black like ink). */
const BED_L_MIN = 28;
const BED_L_MAX = 70;
const BED_CHROMA = 16;
/** A side has a wedge of bed when bed covers this share of it, on a clean straight line. */
const BED_COVER = 0.5;
const LINE_CLEAN = 0.6;
const LINE_UNDER = 0.1;
/** How deep a wedge of bed can go from an edge, as a share of the side across it. */
const BED_DEPTH = 0.04;
/** Straight-card trim: lines at least this share background, at most this share per side. */
const LINE_FULL = 0.9;
const SIDE_LIMIT = 0.015;
const MAX_ANGLE = 3;

type Side = "top" | "bottom" | "left" | "right";
const SIDES: Side[] = ["top", "bottom", "left", "right"];

function pixelOf({ width: w, height: h }: Pixels, side: Side, along: number, depth: number) {
  const [x, y] =
    side === "top"
      ? [along, depth]
      : side === "bottom"
        ? [along, h - 1 - depth]
        : side === "left"
          ? [depth, along]
          : [w - 1 - depth, along];
  return (y * w + x) * 4;
}
const lengthOf = (p: Pixels, side: Side) =>
  side === "top" || side === "bottom" ? p.width : p.height;
const acrossOf = (p: Pixels, side: Side) =>
  side === "top" || side === "bottom" ? p.height : p.width;

function lum(d: ArrayLike<number>, i: number) {
  return 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
}
function isBed(d: ArrayLike<number>, i: number) {
  if (d[i + 3] < 250) return true;
  const l = lum(d, i);
  const c = Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]);
  return l >= BED_L_MIN && l <= BED_L_MAX && c <= BED_CHROMA;
}

/**
 * Depth of the bed at one point of a side; `cap` means it runs too deep to be bed: the card's
 * design when opaque, a missing piece of the card (`hole`) when it's transparent all the way.
 */
function bedDepth(p: Pixels, side: Side, along: number, cap: number) {
  // The bed is grainy: each step looks at 5 neighbours along the edge and takes the majority.
  const len = lengthOf(p, side);
  const bedAt = (k: number) => {
    let n = 0;
    for (let t = Math.max(0, along - 2); t <= Math.min(len - 1, along + 2); t++)
      if (isBed(p.data, pixelOf(p, side, t, k))) n++;
    return n >= 3;
  };
  let k = 0;
  let clear = true;
  while (k < cap) {
    if (p.data[pixelOf(p, side, along, k) + 3] >= 250) clear = false;
    if (bedAt(k)) k++;
    // one stray lighter line inside the grain doesn't end it
    else if (k > 0 && k + 1 < cap && bedAt(k + 1)) k += 2;
    else break;
  }
  return { depth: Math.min(k, cap), hole: k >= cap && clear };
}

type Line = { a: number; b: number; inliers: number; under: number; used: number };

/**
 * depth = a + b * along, as the lower envelope of the points: where the card's own design is
 * dark grey too, the bed looks deeper than it is, never shallower. So points above the line
 * (deeper) are tolerated, points below it count against it. Deterministic RANSAC on 40 evenly
 * spread points, then least squares on the points on the line.
 */
function fitLine(pts: [number, number][]): Line | null {
  if (pts.length < 8) return null;
  const pick = Array.from(
    { length: Math.min(40, pts.length) },
    (_, i) => pts[Math.floor((i * pts.length) / Math.min(40, pts.length))],
  );
  const score = (a: number, b: number) => {
    let on = 0;
    let under = 0;
    for (const [x, y] of pts) {
      const r = y - (a + b * x);
      if (Math.abs(r) <= 2.5) on++;
      else if (r < -3) under++;
    }
    return { on, under };
  };
  let best = { a: 0, b: 0, s: -Infinity };
  for (let i = 0; i < pick.length; i++)
    for (let j = i + 1; j < pick.length; j++) {
      const [x1, y1] = pick[i];
      const [x2, y2] = pick[j];
      if (x2 - x1 < 20) continue;
      const b = (y2 - y1) / (x2 - x1);
      const a = y1 - b * x1;
      const { on, under } = score(a, b);
      const sc = on - 3 * under;
      if (sc > best.s) best = { a, b, s: sc };
    }
  if (!Number.isFinite(best.s)) return null;
  const use = pts.filter(([x, y]) => Math.abs(y - (best.a + best.b * x)) <= 2.5);
  let { a, b } = best;
  if (use.length >= 8) {
    const n = use.length;
    const sx = use.reduce((t, [x]) => t + x, 0);
    const sy = use.reduce((t, [, y]) => t + y, 0);
    const sxx = use.reduce((t, [x]) => t + x * x, 0);
    const sxy = use.reduce((t, [x, y]) => t + x * y, 0);
    const den = n * sxx - sx * sx;
    if (den) {
      b = (n * sxy - sx * sy) / den;
      a = (sy - b * sx) / n;
    }
  }
  const { on, under } = score(a, b);
  return { a, b, inliers: on, under, used: pts.length };
}

type SideScan = {
  side: Side;
  /** Points where the grey ran deeper than any scanner margin: the card's design. */
  design: number;
  /** Points transparent deeper than any margin: part of the card is missing. */
  holes: number;
  samples: number;
  /** Points with bed, and its line (null when there's too little bed to fit one). */
  bed: [number, number][];
  line: Line | null;
};

function scanSide(p: Pixels, side: Side): SideScan {
  const len = lengthOf(p, side);
  const cap = Math.max(4, Math.round(acrossOf(p, side) * BED_DEPTH));
  const from = Math.round(len * 0.06);
  const to = Math.round(len * 0.94);
  let design = 0;
  let holes = 0;
  let samples = 0;
  const bed: [number, number][] = [];
  for (let t = from; t < to; t += 3) {
    samples++;
    const { depth: d, hole } = bedDepth(p, side, t, cap);
    if (hole) holes++;
    else if (d >= cap) design++;
    else if (d >= 1) bed.push([t, d]);
  }
  return {
    side,
    design,
    holes,
    samples,
    bed,
    line: bed.length >= samples * 0.25 ? fitLine(bed) : null,
  };
}

/** Thin shadow pixel: darker than the card a few px in, and getting lighter towards it. */
function isShadow(p: Pixels, side: Side, along: number, depth: number) {
  const d = p.data;
  const len = lengthOf(p, side);
  const avg = (k: number) => {
    let s = 0;
    let n = 0;
    for (let t = along - 2; t <= along + 2; t++) {
      if (t < 0 || t >= len) continue;
      s += lum(d, pixelOf(p, side, t, k));
      n++;
    }
    return s / n;
  };
  const here = avg(depth);
  // A ramp: clearly lighter within the next 4 px (a flat printed black band isn't), and well
  // under the card further in.
  const inside = Math.max(avg(depth + 6), avg(depth + 9), avg(depth + 12));
  const next = Math.max(avg(depth + 1), avg(depth + 2), avg(depth + 3), avg(depth + 4));
  return here < 70 && here <= 0.7 * inside && here + 8 <= next;
}

/** Lines from one edge that are at least 90% background (bed or shadow), up to `max` + 1. */
function edgeLines(p: Pixels, side: Side, max: number) {
  const len = lengthOf(p, side);
  const from = Math.round(len * 0.03);
  const to = Math.round(len * 0.97);
  let k = 0;
  for (; k <= max; k++) {
    let bg = 0;
    let n = 0;
    for (let t = from; t < to; t += 2) {
      n++;
      if (isBed(p.data, pixelOf(p, side, t, k)) || isShadow(p, side, t, k)) bg++;
    }
    if (bg < n * LINE_FULL) break;
  }
  return k;
}

export type CardFix =
  | { kind: "none" }
  | { kind: "cut"; box: Box }
  | { kind: "straighten"; quad: Quad; width: number; height: number; angle: number }
  /** Crooked, but not every edge is in the photo: turn it straight, then trim the edges. */
  | { kind: "rotate"; angle: number }
  | { kind: "rescan"; reason: string };

const isDesignSide = (s: SideScan) => s.design > s.samples * 0.3;

/** Straight card: cut the edge lines that are background, within the per-side limit. */
function straightCut(p: Pixels, scans: Record<Side, SideScan>): CardFix {
  const cut = {} as Record<Side, number>;
  for (const side of SIDES) {
    // a side whose dark grey runs deep is the card's design, never trimmed
    if (isDesignSide(scans[side])) {
      cut[side] = 0;
      continue;
    }
    const max = Math.floor(acrossOf(p, side) * SIDE_LIMIT);
    const k = edgeLines(p, side, max);
    if (k > max) return { kind: "rescan", reason: `more than ${max} px to cut on the ${side}` };
    cut[side] = k;
  }
  if (!SIDES.some((s) => cut[s] > 0)) return { kind: "none" };
  return {
    kind: "cut",
    box: {
      x: cut.left,
      y: cut.top,
      width: p.width - cut.left - cut.right,
      height: p.height - cut.top - cut.bottom,
    },
  };
}

/**
 * What to do with a photo whose transparent margin is already gone: nothing, cut the shadow or
 * bed lines along a straight edge, straighten a crooked card (its four edges as straight lines,
 * at most 3 degrees), or leave it for a rescan when that can't be told for sure.
 */
export function analyzeCard(p: Pixels): CardFix {
  const scans = Object.fromEntries(SIDES.map((s) => [s, scanSide(p, s)])) as Record<Side, SideScan>;
  const holed = SIDES.find((s) => scans[s].holes > 0);
  if (holed) return { kind: "rescan", reason: `part of the card missing (${holed})` };
  const maxSlope = Math.tan((MAX_ANGLE * Math.PI) / 180);
  // Per side: a clean wedge of bed (its line), nothing to measure (the photo's own edge), or
  // plenty of bed that isn't a straight line (can't be told for sure).
  const lines = {} as Record<Side, Line>;
  let messy: Side | null = null;
  let crooked = false;
  for (const side of SIDES) {
    const s = scans[side];
    // A clean wedge steeper than the limit: part of it runs deeper than any margin and would
    // pass for design, but the line says the card is just tilted too much.
    if (
      s.line &&
      s.bed.length >= s.samples * 0.25 &&
      s.line.inliers >= s.line.used * LINE_CLEAN &&
      Math.abs(s.line.b) > maxSlope
    )
      return { kind: "rescan", reason: `tilted more than ${MAX_ANGLE}° (${side})` };
  }
  for (const side of SIDES) {
    const s = scans[side];
    const edge = { a: 0, b: 0, inliers: 0, under: 0, used: 0 };
    if (isDesignSide(s) || s.bed.length < s.samples * BED_COVER) {
      lines[side] = edge;
      continue;
    }
    if (
      !s.line ||
      s.line.inliers < s.line.used * LINE_CLEAN ||
      s.line.under > s.line.used * LINE_UNDER ||
      Math.abs(s.line.b) > maxSlope
    ) {
      messy = side;
      lines[side] = edge;
      continue;
    }
    lines[side] = s.line;
    if (Math.abs(s.line.b) * lengthOf(p, side) * 0.88 >= 3) crooked = true;
  }
  if (!crooked)
    return messy
      ? { kind: "rescan", reason: `${messy} edge not a straight line` }
      : straightCut(p, scans);
  if (messy) return { kind: "rescan", reason: `crooked, ${messy} edge not a straight line` };
  const tilt: Record<Side, number> = {
    top: lines.top.b,
    bottom: -lines.bottom.b,
    left: -lines.left.b,
    right: lines.right.b,
  };
  const measuredSides = SIDES.filter((s) => lines[s].used > 0);
  const measured = measuredSides.map((s) => (Math.atan(tilt[s]) * 180) / Math.PI);
  const angle = measured.reduce((x, y) => x + y, 0) / measured.length;
  if (Math.abs(angle) > MAX_ANGLE) return { kind: "rescan", reason: `tilted ${angle.toFixed(1)}°` };
  if (Math.max(...measured) - Math.min(...measured) > 0.6)
    return { kind: "rescan", reason: "crooked, edges disagree on the angle" };
  // Part of the outline is beyond the photo: a plain turn, then the straight-edge trim.
  if (measuredSides.length < 4) return { kind: "rotate", angle };

  // Edges in photo coordinates: top y = at + bt*x, bottom y = H-1-(ab + bb*x),
  // left x = al + bl*y, right x = W-1-(ar + br*y). The corners are where they cross.
  const W1 = p.width - 1;
  const H1 = p.height - 1;
  const { top: T, bottom: B, left: L, right: R } = lines;
  const cross = (yRow: (x: number) => number, xCol: (y: number) => number): Pt => {
    let x = xCol(yRow(0));
    for (let i = 0; i < 20; i++) x = xCol(yRow(x)); // converges fast for small tilts
    return { x, y: yRow(x) };
  };
  const topY = (x: number) => T.a + T.b * x;
  const botY = (x: number) => H1 - (B.a + B.b * x);
  const leftX = (y: number) => L.a + L.b * y;
  const rightX = (y: number) => W1 - (R.a + R.b * y);
  const c: Quad = [
    cross(topY, leftX),
    cross(topY, rightX),
    cross(botY, rightX),
    cross(botY, leftX),
  ];
  if (c.some((q) => q.x < -1 || q.y < -1 || q.x > W1 + 1 || q.y > H1 + 1))
    return { kind: "rescan", reason: "crooked, a corner is outside the photo" };
  const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
  const width = Math.round((dist(c[0], c[1]) + dist(c[3], c[2])) / 2) + 1;
  const height = Math.round((dist(c[0], c[3]) + dist(c[1], c[2])) / 2) + 1;
  // The lines run through the first card pixel's centre; the quad spans whole pixels.
  const quad: Quad = [
    { x: c[0].x, y: c[0].y },
    { x: c[1].x + 1, y: c[1].y },
    { x: c[2].x + 1, y: c[2].y + 1 },
    { x: c[3].x, y: c[3].y + 1 },
  ];
  return { kind: "straighten", quad, width, height, angle };
}

export type CleanResult = {
  kind: "none" | "cut" | "straighten" | "rescan";
  /** The photo to use (the same object when nothing changed). */
  pixels: Pixels;
  reason?: string;
  angle?: number;
};

function cropPixels(p: Pixels, b: Box): Pixels {
  const out = new Uint8ClampedArray(b.width * b.height * 4);
  for (let y = 0; y < b.height; y++)
    for (let x = 0; x < b.width * 4; x++)
      out[y * b.width * 4 + x] = p.data[((b.y + y) * p.width + b.x) * 4 + x];
  return { data: out, width: b.width, height: b.height };
}

/** The whole fix, after the transparent trim: straighten (then cut), cut, or leave. */
export function cleanCard(p: Pixels): CleanResult {
  const fix = analyzeCard(p);
  if (fix.kind === "none") return { kind: "none", pixels: p };
  if (fix.kind === "rescan") return { kind: "rescan", pixels: p, reason: fix.reason };
  if (fix.kind === "cut") return { kind: "cut", pixels: cropPixels(p, fix.box) };
  let warped: Pixels;
  if (fix.kind === "rotate") {
    // Each output pixel from the photo turned by the card's tilt about the centre; what falls
    // outside the photo is transparent, so the edge trim takes it off with the bed.
    const t = (fix.angle * Math.PI) / 180;
    const cx = p.width / 2;
    const cy = p.height / 2;
    const turn = (x: number, y: number): Pt => ({
      x: cx + (x - cx) * Math.cos(t) - (y - cy) * Math.sin(t),
      y: cy + (x - cx) * Math.sin(t) + (y - cy) * Math.cos(t),
    });
    const quad: Quad = [turn(0, 0), turn(p.width, 0), turn(p.width, p.height), turn(0, p.height)];
    warped = {
      data: warpPixels(p.data, p.width, p.height, quad, p.width, p.height, true),
      width: p.width,
      height: p.height,
    };
    // The turned photo leaves empty wedges at its edges, too thin at one end for the line trim:
    // keep the largest straight rectangle inside it, within the per-side limit.
    const sin = Math.abs(Math.sin(t));
    const cos = Math.cos(t);
    const ix = Math.ceil(sin * (p.height / 2) + (1 - cos) * (p.width / 2)) + 1;
    const iy = Math.ceil(sin * (p.width / 2) + (1 - cos) * (p.height / 2)) + 1;
    if (ix > p.width * SIDE_LIMIT || iy > p.height * SIDE_LIMIT)
      return {
        kind: "rescan",
        pixels: p,
        reason: `turning ${fix.angle.toFixed(1)}° would cut too much`,
      };
    warped = cropPixels(warped, {
      x: ix,
      y: iy,
      width: p.width - 2 * ix,
      height: p.height - 2 * iy,
    });
  } else
    warped = {
      data: warpPixels(p.data, p.width, p.height, fix.quad, fix.width, fix.height),
      width: fix.width,
      height: fix.height,
    };
  // The outermost line of the warp is half background (bilinear at the card's edge): drop it.
  warped = cropPixels(warped, { x: 1, y: 1, width: warped.width - 2, height: warped.height - 2 });
  // Straight now: the same edge trim takes off any thin shadow left along the edges.
  const after = analyzeCard(warped);
  if (after.kind === "cut")
    return { kind: "straighten", pixels: cropPixels(warped, after.box), angle: fix.angle };
  if (after.kind === "rescan")
    return { kind: "rescan", pixels: p, reason: `after straightening: ${after.reason}` };
  return { kind: "straighten", pixels: warped, angle: fix.angle };
}

export type CleanImage = {
  /** transparent: only the transparent margin went (Pedido 29); the rest as in CleanResult. */
  kind: "none" | "transparent" | "cut" | "straighten" | "rescan";
  /** What to draw: the photo itself when nothing changed, else a canvas of the clean card. */
  image: HTMLImageElement | HTMLCanvasElement | ImageBitmap;
  width: number;
  height: number;
  /** For the admin: "12 px border removed · straightened 0.9°". Empty when nothing changed. */
  label: string;
  reason?: string;
};

/**
 * The one clean-up every card photo goes through (uploader, vault, .glb, Wallet, the Trim
 * tool): the transparent margin off, then the scanner bed or shadow off, straightening a
 * crooked card. A photo that needs a rescan only loses its transparent margin.
 */
export function cleanCardImage(source: Source, warn?: (message: string) => void): CleanImage {
  const { width, height } = sizeOf(source);
  const box = opaqueArea(source, warn);
  const area = box ?? { x: 0, y: 0, width, height };
  const canvas = document.createElement("canvas");
  canvas.width = area.width;
  canvas.height = area.height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return { kind: "none", image: source, width, height, label: "" };
  ctx.drawImage(source, area.x, area.y, area.width, area.height, 0, 0, area.width, area.height);
  let pixels: ImageData;
  try {
    pixels = ctx.getImageData(0, 0, area.width, area.height);
  } catch {
    return { kind: "none", image: source, width, height, label: "" }; // not readable (CORS)
  }
  const result = cleanCard(pixels);
  const parts = box ? [`${trimLabel(box, width, height)} transparent border removed`] : [];
  if (result.kind === "straighten")
    parts.push(`straightened ${Math.abs(result.angle ?? 0).toFixed(1)}°`);
  if (result.kind === "cut") parts.push("scanner shadow removed");
  if (result.kind === "rescan" && warn) warn(`Crooked scan, rescan: ${result.reason}`);
  if (result.kind === "none" || result.kind === "rescan") {
    if (!box)
      return { kind: result.kind, image: source, width, height, label: "", reason: result.reason };
    return {
      kind: result.kind === "none" ? "transparent" : "rescan",
      image: canvas,
      width: area.width,
      height: area.height,
      label: parts.join(" · "),
      reason: result.reason,
    };
  }
  const out = document.createElement("canvas");
  out.width = result.pixels.width;
  out.height = result.pixels.height;
  out
    .getContext("2d")
    ?.putImageData(
      new ImageData(
        new Uint8ClampedArray(result.pixels.data as ArrayLike<number>),
        result.pixels.width,
        result.pixels.height,
      ),
      0,
      0,
    );
  return {
    kind: result.kind,
    image: out,
    width: out.width,
    height: out.height,
    label: parts.join(" · "),
  };
}
