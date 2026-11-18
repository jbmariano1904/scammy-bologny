/**
 * Straightens a photo of a card (Pedido 19), in the browser, with no outside service: the
 * customer drags the 4 corners onto the card's own corners; a homography maps the output
 * rectangle back onto that quad and every output pixel is sampled (bilinear) from the photo.
 * Output: 1060×1484 (5:7), or 1484×1060 for a card lying down, as WebP (JPG where WebP isn't
 * available).
 */
export type Pt = { x: number; y: number };
/** Top-left, top-right, bottom-right, bottom-left — in the photo's own pixels. */
export type Quad = [Pt, Pt, Pt, Pt];

export const OUT_W = 1060;
export const OUT_H = 1484;
/** Big photos are shrunk to this long edge before warping: plenty for a 1484 px output. */
const SOURCE_MAX = 2600;

/** The corners to start from: a 5:7 rectangle, centred, filling most of the photo. */
export function defaultQuad(w: number, h: number, landscape = false): Quad {
  const ratio = landscape ? OUT_H / OUT_W : OUT_W / OUT_H;
  let qw = w * 0.84;
  let qh = qw / ratio;
  if (qh > h * 0.84) {
    qh = h * 0.84;
    qw = qh * ratio;
  }
  const x0 = (w - qw) / 2;
  const y0 = (h - qh) / 2;
  return [
    { x: x0, y: y0 },
    { x: x0 + qw, y: y0 },
    { x: x0 + qw, y: y0 + qh },
    { x: x0, y: y0 + qh },
  ];
}

/**
 * The 3×3 homography (as 8 numbers, h33 = 1) taking each `from` point to its `to` point.
 * Gaussian elimination on the usual 8×8 system.
 */
export function homography(from: Quad, to: Quad): number[] {
  const A: number[][] = [];
  for (let i = 0; i < 4; i++) {
    const { x, y } = from[i];
    const { x: X, y: Y } = to[i];
    A.push([x, y, 1, 0, 0, 0, -X * x, -X * y, X]);
    A.push([0, 0, 0, x, y, 1, -Y * x, -Y * y, Y]);
  }
  for (let c = 0; c < 8; c++) {
    let p = c;
    for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    if (Math.abs(A[p][c]) < 1e-12) throw new Error("Those corners don't make a card shape.");
    [A[c], A[p]] = [A[p], A[c]];
    for (let r = 0; r < 8; r++) {
      if (r === c) continue;
      const f = A[r][c] / A[c][c];
      for (let k = c; k < 9; k++) A[r][k] -= f * A[c][k];
    }
  }
  return A.map((row, i) => row[8] / row[i]);
}

export function apply(h: number[], x: number, y: number): Pt {
  const d = h[6] * x + h[7] * y + 1;
  return { x: (h[0] * x + h[1] * y + h[2]) / d, y: (h[3] * x + h[4] * y + h[5]) / d };
}

/** True when the four corners go round without crossing (a usable card outline). */
export function isConvex(q: Quad): boolean {
  let sign = 0;
  for (let i = 0; i < 4; i++) {
    const a = q[i];
    const b = q[(i + 1) % 4];
    const c = q[(i + 2) % 4];
    const z = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
    if (Math.abs(z) < 1e-9) return false;
    if (sign === 0) sign = Math.sign(z);
    else if (Math.sign(z) !== sign) return false;
  }
  return true;
}

export function loadImage(file: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("That photo couldn't be opened."));
    };
    img.src = url;
  });
}

/** Warps the quad of `img` onto the output rectangle and encodes it. */
export async function straighten(
  img: HTMLImageElement,
  quad: Quad,
  landscape = false,
): Promise<Blob> {
  if (!isConvex(quad)) throw new Error("Those corners don't make a card shape.");
  const W = landscape ? OUT_H : OUT_W;
  const H = landscape ? OUT_W : OUT_H;

  // The photo, shrunk if it's huge, as pixels.
  const k = Math.min(1, SOURCE_MAX / Math.max(img.naturalWidth, img.naturalHeight));
  const sw = Math.round(img.naturalWidth * k);
  const sh = Math.round(img.naturalHeight * k);
  const src = document.createElement("canvas");
  src.width = sw;
  src.height = sh;
  const sctx = src.getContext("2d", { willReadFrequently: true });
  if (!sctx) throw new Error("This browser can't edit photos.");
  sctx.drawImage(img, 0, 0, sw, sh);
  const sp = sctx.getImageData(0, 0, sw, sh).data;

  const rect: Quad = [
    { x: 0, y: 0 },
    { x: W, y: 0 },
    { x: W, y: H },
    { x: 0, y: H },
  ];
  const scaled = quad.map((p) => ({ x: p.x * k, y: p.y * k })) as Quad;
  const h = homography(rect, scaled);

  const out = document.createElement("canvas");
  out.width = W;
  out.height = H;
  const octx = out.getContext("2d");
  if (!octx) throw new Error("This browser can't edit photos.");
  const od = octx.createImageData(W, H);
  const o = od.data;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const d = h[6] * (x + 0.5) + h[7] * (y + 0.5) + 1;
      const fx = (h[0] * (x + 0.5) + h[1] * (y + 0.5) + h[2]) / d - 0.5;
      const fy = (h[3] * (x + 0.5) + h[4] * (y + 0.5) + h[5]) / d - 0.5;
      const x0 = Math.max(0, Math.min(sw - 1, Math.floor(fx)));
      const y0 = Math.max(0, Math.min(sh - 1, Math.floor(fy)));
      const x1 = Math.min(sw - 1, x0 + 1);
      const y1 = Math.min(sh - 1, y0 + 1);
      const ax = Math.max(0, Math.min(1, fx - x0));
      const ay = Math.max(0, Math.min(1, fy - y0));
      const i00 = (y0 * sw + x0) * 4;
      const i10 = (y0 * sw + x1) * 4;
      const i01 = (y1 * sw + x0) * 4;
      const i11 = (y1 * sw + x1) * 4;
      const t = (y * W + x) * 4;
      for (let c = 0; c < 3; c++) {
        const top = sp[i00 + c] + (sp[i10 + c] - sp[i00 + c]) * ax;
        const bot = sp[i01 + c] + (sp[i11 + c] - sp[i01 + c]) * ax;
        o[t + c] = top + (bot - top) * ay;
      }
      o[t + 3] = 255;
    }
  }
  octx.putImageData(od, 0, 0);

  const encode = (type: string) =>
    new Promise<Blob | null>((resolve) => out.toBlob(resolve, type, 0.86));
  const webp = await encode("image/webp");
  if (webp && webp.type === "image/webp") return webp;
  const jpg = await encode("image/jpeg");
  if (!jpg) throw new Error("Couldn't save the photo.");
  return jpg;
}
