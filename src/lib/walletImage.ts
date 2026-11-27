import { supabase } from "@/integrations/supabase/client";
import { resolveImage, type Card } from "@/lib/cards";
import { loadImage } from "@/lib/imageUpload";
import { walletRefreshCard } from "@/lib/googleWallet.functions";
import { cardArea, type Box } from "@/lib/photoTrim";

/**
 * The card's image for Google Wallet (Pedido 23). Wallet doesn't take WebP, and Google's size
 * for a generic pass's hero image is 1032 x 812. This draws that PNG in the admin's browser
 * (which decodes WebP): near-black background, a faint red glow, the front whole and almost the
 * full height (40 px top and bottom), a little left of centre, and the back — if there is one —
 * behind it, tilted 7° and peeking out on the right. No text: the pass
 * already has the title and the certificate.
 */
export const WALLET_W = 1032;
export const WALLET_H = 812;
const PAD = 40;
const BUCKET = "wallet-images";

type Source = Pick<Card, "id" | "image_url" | "extra_images">;

/** The photos the wallet image is drawn from; a change in these means a new image. */
export const walletSources = (c: Pick<Card, "image_url" | "extra_images">) =>
  [c.image_url ?? "", c.extra_images?.[0] ?? ""].join("|");

function roundedImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  /** The opaque part of the photo (Pedido 29: no transparent scanner margin). */
  area: Box,
  w: number,
  h: number,
  radius: number,
) {
  // Shadow from a filled shape, then the photo clipped to the same rounded corners.
  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.75)";
  ctx.shadowBlur = 48;
  ctx.shadowOffsetY = 18;
  ctx.fillStyle = "#000";
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h / 2, w, h, radius);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h / 2, w, h, radius);
  ctx.clip();
  ctx.drawImage(img, area.x, area.y, area.width, area.height, -w / 2, -h / 2, w, h);
  ctx.restore();
  // A thin light edge, like the card surfaces on the site.
  ctx.save();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(-w / 2 + 0.75, -h / 2 + 0.75, w - 1.5, h - 1.5, radius);
  ctx.stroke();
  ctx.restore();
}

/** Fits the whole card (the photo's opaque part) in the box, never cropping. */
function fit(area: Box, maxW: number, maxH: number) {
  const s = Math.min(maxW / area.width, maxH / area.height);
  return { w: Math.round(area.width * s), h: Math.round(area.height * s) };
}

export async function drawWalletImage(frontUrl: string, backUrl?: string | null): Promise<Blob> {
  const front = await loadImage(resolveImage(frontUrl));
  // A back that won't load just isn't drawn.
  const back = backUrl ? await loadImage(resolveImage(backUrl)).catch(() => null) : null;

  const canvas = document.createElement("canvas");
  canvas.width = WALLET_W;
  canvas.height = WALLET_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas not supported");
  ctx.imageSmoothingQuality = "high";

  // --background, with a faint --neon glow behind the card.
  ctx.fillStyle = "#0e0909";
  ctx.fillRect(0, 0, WALLET_W, WALLET_H);
  const frontArea = cardArea(front);
  const f = fit(frontArea, WALLET_W * 0.6, WALLET_H - PAD * 2);
  const radius = Math.max(8, Math.round(Math.min(f.w, f.h) * 0.035));
  const cy = WALLET_H / 2;
  // With a back, the front sits a little left so the pair is centred; alone, it's centred.
  const cx = back ? WALLET_W / 2 - f.w * 0.16 : WALLET_W / 2;
  const glow = ctx.createRadialGradient(cx, cy, 20, cx, cy, 560);
  glow.addColorStop(0, "rgba(232, 40, 30, 0.30)");
  glow.addColorStop(0.55, "rgba(232, 40, 30, 0.08)");
  glow.addColorStop(1, "rgba(232, 40, 30, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, WALLET_W, WALLET_H);

  if (back) {
    const backArea = cardArea(back);
    const b = fit(backArea, f.w * 0.94, f.h * 0.94);
    ctx.save();
    ctx.translate(cx + f.w * 0.36, cy + 8);
    ctx.rotate((7 * Math.PI) / 180);
    ctx.globalAlpha = 0.92;
    roundedImage(ctx, back, backArea, b.w, b.h, radius);
    ctx.restore();
  }

  ctx.save();
  ctx.translate(cx, cy);
  roundedImage(ctx, front, frontArea, f.w, f.h, radius);
  ctx.restore();

  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Couldn't make the PNG"))),
      "image/png",
    ),
  );
}

/**
 * Draws, uploads (wallet-images/<card_id>.png, overwriting) and stores the URL on the card. The
 * ?v= changes with each image, so Google and browsers don't keep showing an old one.
 */
export async function generateWalletImage(card: Source): Promise<string> {
  if (!card.image_url) throw new Error("The card has no photo");
  const blob = await drawWalletImage(card.image_url, card.extra_images?.[0] ?? null);
  const path = `${card.id}.png`;
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, blob, { upsert: true, contentType: "image/png", cacheControl: "300" });
  if (error) throw error;
  const url = `${supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl}?v=${Date.now()}`;
  const { error: saveError } = await supabase
    .from("cards")
    .update({ wallet_image_url: url })
    .eq("id", card.id);
  if (saveError) throw saveError;
  return url;
}

/**
 * Pedido 23: once the image is stored, the passes of this card that customers already saved get
 * it too (server side, same Wallet key). Returns how many were updated.
 */
export async function refreshSavedPasses(cardId: string): Promise<number> {
  const { updated } = await walletRefreshCard({ data: { cardId } });
  return updated;
}
