import type { Area } from "react-easy-crop";
import {
  ASPECT_MAX,
  ASPECT_MIN,
  cardFormatSpec,
  LOW_RES_LONG_EDGE,
  THUMB_LONG_EDGE,
  type CardFormat,
} from "@/lib/cardFormats";

/** Non-blocking notes about the photo that will be uploaded. */
export function imageWarnings(width: number, height: number, format?: CardFormat): string[] {
  const ratio = width / height;
  const warnings: string[] = [];
  if (ratio < ASPECT_MIN || ratio > ASPECT_MAX) {
    warnings.push(`Extreme ratio (${ratio.toFixed(2)}) — the vault will clamp it`);
  } else if (format) {
    const spec = cardFormatSpec(format);
    if (Math.abs(ratio - spec.expectedAspect) / spec.expectedAspect > 0.15) {
      warnings.push(
        `Ratio ${ratio.toFixed(2)} is far from a ${spec.label.toLowerCase()} (~${spec.expectedAspect.toFixed(2)})`,
      );
    }
  }
  if (Math.max(width, height) < LOW_RES_LONG_EDGE) {
    warnings.push(`Low resolution (${Math.max(width, height)} px long edge) — softens in the dive`);
  }
  return warnings;
}

function toBlob(canvas: HTMLCanvasElement, mime: string): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Failed to encode image"))),
      mime,
      0.92,
    );
  });
}

/**
 * Crop to the pixel rect and scale down so the long edge is at most `maxEdge` — never up.
 * WebP, or JPEG where the browser can't encode WebP (toBlob then hands back a PNG).
 */
export async function encodeImage(
  img: CanvasImageSource,
  area: Area,
  maxEdge: number,
  /** Force one format (badges: PNG, so transparency survives). */
  type?: "image/png",
): Promise<{ blob: Blob; width: number; height: number }> {
  const scale = Math.min(1, maxEdge / Math.max(area.width, area.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(area.width * scale);
  canvas.height = Math.round(area.height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas not supported");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, area.x, area.y, area.width, area.height, 0, 0, canvas.width, canvas.height);
  if (type) return { blob: await toBlob(canvas, type), width: canvas.width, height: canvas.height };
  let blob = await toBlob(canvas, "image/webp");
  if (blob.type !== "image/webp") blob = await toBlob(canvas, "image/jpeg");
  return { blob, width: canvas.width, height: canvas.height };
}

/** A new storage name, `yyyy/mm/<uuid>` (no extension): never the name of an existing file. */
export function randomBase(): string {
  const date = new Date();
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, "0");
  const rand =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : Math.random().toString(36).slice(2);
  return `${yyyy}/${mm}/${rand}`;
}

/** Loads an image with CORS, so its pixels can be read back from a canvas. */
export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Couldn't load the image"));
    img.src = src;
  });
}

/**
 * The listing thumbnail of an existing photo: the whole image, long edge scaled down to
 * THUMB_LONG_EDGE — the same encoding the uploader uses. WebP only, since it is stored as
 * `<name>.w800.webp`.
 */
export async function makeThumb(src: string): Promise<Blob> {
  const img = await loadImage(src);
  const area = { x: 0, y: 0, width: img.naturalWidth, height: img.naturalHeight };
  const { blob } = await encodeImage(img, area, THUMB_LONG_EDGE);
  if (blob.type !== "image/webp") throw new Error("This browser can't encode WebP");
  return blob;
}
