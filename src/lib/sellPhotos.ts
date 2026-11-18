import { supabase } from "@/integrations/supabase/client";
import { encodeImage, loadImage } from "@/lib/imageUpload";

/** Private bucket for "Sell to us" photos: visitors upload, only admins read. */
export const SELL_BUCKET = "sell-photos";
export const SELL_MAX_PHOTOS = 6;
/** The bucket refuses anything bigger, so the browser checks first. */
export const SELL_MAX_BYTES = 5 * 1024 * 1024;
/** Long edge after the browser shrinks a photo: enough to judge corners and surface. */
const SELL_LONG_EDGE = 2000;

/** Why a picked file can't be sent, or null. Checked before anything is uploaded. */
export function sellPhotoProblem(file: File): string | null {
  if (!file.type.startsWith("image/")) return `${file.name} isn't an image.`;
  return null;
}

/**
 * Shrinks one photo in the browser (same encoder as the admin uploader) and uploads it under a
 * random name (inside `folder`, e.g. "appraise/"). Returns the stored path — the bucket is private, so there is no public URL.
 */
export async function uploadSellPhoto(file: File, folder = ""): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImage(objectUrl);
    const area = { x: 0, y: 0, width: img.naturalWidth, height: img.naturalHeight };
    const { blob } = await encodeImage(img, area, SELL_LONG_EDGE);
    if (blob.size > SELL_MAX_BYTES)
      throw new Error(`${file.name} is over 5 MB even after shrinking.`);
    const ext = blob.type === "image/webp" ? "webp" : "jpg";
    const d = new Date();
    const path = `${folder}${d.getUTCFullYear()}/${String(d.getUTCMonth() + 1).padStart(2, "0")}/${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage
      .from(SELL_BUCKET)
      .upload(path, blob, { contentType: blob.type, upsert: false });
    if (error) throw new Error(`Couldn't upload ${file.name}: ${error.message}`);
    return path;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/** Admin only: links that open the photos for ten minutes. */
export async function signedSellPhotoUrls(paths: string[]): Promise<string[]> {
  if (paths.length === 0) return [];
  const { data, error } = await supabase.storage.from(SELL_BUCKET).createSignedUrls(paths, 600);
  if (error) throw error;
  return (data ?? []).map((d) => d.signedUrl ?? "").filter(Boolean);
}
