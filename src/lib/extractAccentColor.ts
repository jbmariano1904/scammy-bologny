/**
 * Literal implementation of the extraction rule from Phase 5 / 04-tcg-cor-adaptativa.html:
 * sample the image at 48px width, ignore pixels with luminance below 0.10 or above 0.94, weight
 * each remaining pixel by pow(saturation, 2.2) * (1 - |luminance - 0.55|), and saturate the
 * result so its highest channel reaches 235. Images live in Supabase Storage, so the canvas
 * needs crossOrigin = "anonymous" or getImageData throws on the tainted canvas.
 *
 * `region` (percent of the image, e.g. a slab's artRegion) samples only that window — on a slab
 * the whole photo would pick up the grading label. An empty or out-of-image region returns null.
 */
export async function extractAccentColor(
  imageUrl: string,
  region?: { x0: number; x1: number; y0: number; y1: number },
): Promise<string | null> {
  const img = await loadImage(imageUrl);
  const box = region ?? { x0: 0, x1: 100, y0: 0, y1: 100 };
  if (
    box.x0 < 0 ||
    box.y0 < 0 ||
    box.x1 > 100 ||
    box.y1 > 100 ||
    box.x1 <= box.x0 ||
    box.y1 <= box.y0
  ) {
    return null;
  }
  const sx = (box.x0 / 100) * img.naturalWidth;
  const sy = (box.y0 / 100) * img.naturalHeight;
  const sw = ((box.x1 - box.x0) / 100) * img.naturalWidth;
  const sh = ((box.y1 - box.y0) / 100) * img.naturalHeight;
  if (sw < 1 || sh < 1) return null;

  const width = 48;
  const height = Math.max(1, Math.round((sh / sw) * width));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, width, height);

  let data: Uint8ClampedArray;
  try {
    data = ctx.getImageData(0, 0, width, height).data;
  } catch {
    return null; // tainted canvas (CORS) — caller falls back to the brand tint
  }

  let rSum = 0;
  let gSum = 0;
  let bSum = 0;
  let wSum = 0;

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i] / 255;
    const g = data[i + 1] / 255;
    const b = data[i + 2] / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const luminance = (max + min) / 2;
    if (luminance < 0.1 || luminance > 0.94) continue;

    const saturation = max === min ? 0 : (max - min) / (1 - Math.abs(2 * luminance - 1));
    const weight = Math.pow(saturation, 2.2) * (1 - Math.abs(luminance - 0.55));
    if (weight <= 0) continue;

    rSum += r * weight;
    gSum += g * weight;
    bSum += b * weight;
    wSum += weight;
  }

  if (wSum === 0) return null;

  let r = rSum / wSum;
  let g = gSum / wSum;
  let b = bSum / wSum;

  const maxChannel = Math.max(r, g, b) || 1;
  const scale = 235 / 255 / maxChannel;
  r = Math.min(1, r * scale);
  g = Math.min(1, g * scale);
  b = Math.min(1, b * scale);

  return rgbToHex(r, g, b);
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = url;
  });
}

function rgbToHex(r: number, g: number, b: number): string {
  const c = (v: number) =>
    Math.round(Math.min(255, Math.max(0, v * 255)))
      .toString(16)
      .padStart(2, "0");
  return `#${c(r)}${c(g)}${c(b)}`;
}
