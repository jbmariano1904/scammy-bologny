import { supabase } from "@/integrations/supabase/client";
import { collectorCardPng, type CardFace } from "@/lib/collectorCard";
import { walletRefreshCollector } from "@/lib/googleWallet.functions";

/**
 * Pedido 25: the collector's own card as the big picture on their Google Wallet pass. Drawn in
 * their browser (the same drawing as "Save image"), centred on a dark 1032 x 812 background —
 * Google's size for a generic pass's hero image, as the card pictures in Pedido 23.
 * Stored at wallet-images/collector/<user_id>-<version>.png; the old file goes when a new one lands.
 */
const W = 1032;
const H = 812;
const PAD = 40;
const BUCKET = "wallet-images";

/** What the picture is drawn from: a change here means a new picture. */
export const collectorImageKey = (face: CardFace) =>
  JSON.stringify([
    face.handle,
    face.display_name?.trim() || null,
    face.club,
    face.collects,
    face.looking_for,
    face.level ?? null,
    face.collector_number,
    face.logoUrl ?? null,
    (face.badges ?? []).map((b) => [b.id, b.imageUrl ?? null]),
  ]);

export async function drawCollectorWalletImage(face: CardFace): Promise<Blob> {
  const card = await createImageBitmap(await collectorCardPng(face));
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("This browser can't draw images.");
  ctx.imageSmoothingQuality = "high";
  ctx.fillStyle = "#0e0909"; // --background
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W / 2, H / 2, 20, W / 2, H / 2, 560);
  glow.addColorStop(0, "rgba(232, 40, 30, 0.30)");
  glow.addColorStop(0.55, "rgba(232, 40, 30, 0.08)");
  glow.addColorStop(1, "rgba(232, 40, 30, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);
  const h = H - PAD * 2;
  const w = Math.round((card.width / card.height) * h);
  const x = (W - w) / 2;
  // The PNG's frame sits 36 px in (of 1080), radius 48, 6 px line: keep only what's inside it,
  // so its square background doesn't show, and put the neon glow back around it.
  const k = w / card.width;
  const inset = (36 - 3) * k;
  const frame = [x + inset, PAD + inset, w - inset * 2, h - inset * 2, 51 * k] as const;
  ctx.save();
  ctx.shadowColor = "rgba(255, 45, 26, 0.75)";
  ctx.shadowBlur = 36;
  ctx.fillStyle = "#0e0909";
  ctx.beginPath();
  ctx.roundRect(...frame);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(...frame);
  ctx.clip();
  ctx.drawImage(card, x, PAD, w, h);
  ctx.restore();
  return new Promise((resolve, reject) =>
    c.toBlob((b) => (b ? resolve(b) : reject(new Error("Couldn't make the PNG"))), "image/png"),
  );
}

/** This person's files in the bucket (only theirs are visible to them). */
async function myFiles(userId: string): Promise<string[]> {
  const { data, error } = await supabase.storage
    .from(BUCKET)
    .list("collector", { search: `${userId}-`, limit: 100 });
  if (error) throw error;
  return (data ?? [])
    .map((f) => `collector/${f.name}`)
    .filter((p) => p.startsWith(`collector/${userId}-`));
}

/**
 * Draws, uploads and stores the picture when what it shows has changed, removes the old file,
 * then refreshes the pass they already saved. Throws when the picture couldn't be made or
 * stored — the pass then keeps what it had (the logo, or no picture).
 */
export async function syncCollectorWalletImage(
  userId: string,
  face: CardFace,
  stored: { wallet_image_url: string | null; wallet_image_key: string | null },
): Promise<boolean> {
  const key = collectorImageKey(face);
  if (stored.wallet_image_url && stored.wallet_image_key === key) return false;
  const blob = await drawCollectorWalletImage(face);
  if (blob.size > 5 * 1024 * 1024) throw new Error("The picture came out too big.");
  const before = await myFiles(userId).catch(() => [] as string[]);
  const path = `collector/${userId}-${Date.now()}.png`;
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, blob, { contentType: "image/png", cacheControl: "31536000" });
  if (error) throw error;
  const url = supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
  const { error: saveError } = await supabase
    .from("profiles")
    .update({ wallet_image_url: url, wallet_image_key: key })
    .eq("user_id", userId);
  if (saveError) {
    await supabase.storage.from(BUCKET).remove([path]);
    throw saveError;
  }
  const old = before.filter((p) => p !== path);
  if (old.length) await supabase.storage.from(BUCKET).remove(old);
  // The saved pass: best effort, it also picks the picture up the next time they tap the button.
  await walletRefreshCollector().catch(() => undefined);
  return true;
}

/** Account deletion: their pictures go first, like the photos of their collection. */
export async function removeMyCollectorImages(userId: string): Promise<void> {
  const files = await myFiles(userId);
  if (!files.length) return;
  const { error } = await supabase.storage.from(BUCKET).remove(files);
  if (error) throw error;
}
