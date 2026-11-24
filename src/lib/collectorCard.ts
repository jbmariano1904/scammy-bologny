import type { Collects } from "@/lib/account";
import { badgeShort as badgeShortName } from "@/lib/badges";

export type CardFace = {
  handle: string;
  /** A logo an admin put in the middle of the card instead of the emblem (public URL). */
  logoUrl?: string | null;
  /** Optional: shown big, with the @handle smaller under it. */
  display_name?: string | null;
  club: string | null;
  collects: Collects;
  looking_for: string | null;
  /** Null while the card is still being made: the number is handed out on save. */
  collector_number: number | null;
  /** The collector level's name (Pedido 16, item 6), when there is one. */
  level?: string | null;
  /** Pedido 25: card-show badges, oldest first. Undefined = don't show the row. */
  badges?: BadgeFace[];
};

export type BadgeFace = {
  id: string;
  name: string;
  /** "NOV 26" — for the badge drawn by the site when there's no image. */
  when: string;
  imageUrl?: string | null;
};

const COLLECTS_LABEL: Record<Collects, string> = {
  football: "Football",
  tcg: "TCG",
  both: "Football & TCG",
};

export const collectsLabel = (c: Collects) => COLLECTS_LABEL[c];
export const collectorNo = (n: number | null) => (n == null ? "····" : String(n).padStart(4, "0"));

export function cardRows(face: CardFace): [string, string][] {
  return [
    ["Club", face.club || "No club, just cards"],
    ["Collects", COLLECTS_LABEL[face.collects]],
    ...(face.looking_for ? ([["Chasing", face.looking_for]] as [string, string][]) : []),
    ...(face.level ? ([["Level", face.level]] as [string, string][]) : []),
    ["No.", collectorNo(face.collector_number)],
  ];
}

const W = 1080;
const H = 1512;

function loadImg(src: string, crossOrigin = false): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    // Images from storage need CORS, or the canvas can't be saved as a PNG.
    if (crossOrigin) img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Couldn't load ${src}`));
    img.src = src;
  });
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (ctx.measureText(next).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines.slice(0, 2);
}

/**
 * The card as a 1080×1512 PNG for stories, drawn in the browser: the shop's wordmark and mark,
 * the details and scammycollectors.com. Nothing leaves the device.
 */
export async function collectorCardPng(face: CardFace): Promise<Blob> {
  await Promise.all([
    document.fonts.load('900 120px "Archivo"'),
    document.fonts.load('800 30px "Archivo"'),
    document.fonts.load('400 40px "JetBrains Mono"'),
  ]);
  const shownBadges = (face.badges ?? []).slice(0, 6);
  const [wordmark, mark, logo, badgeImgs] = await Promise.all([
    loadImg("/brand/scammy-text.webp"),
    loadImg("/brand/scammy-mark-outline.png"),
    // The collector's own logo, when there is one; if it won't load, the emblem stays.
    face.logoUrl ? loadImg(face.logoUrl, true).catch(() => null) : Promise.resolve(null),
    // A badge picture that won't load is drawn as the site's own seal.
    Promise.all(
      shownBadges.map((b) =>
        b.imageUrl ? loadImg(b.imageUrl, /^https?:/.test(b.imageUrl)).catch(() => null) : null,
      ),
    ),
  ]);
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("This browser can't draw images.");

  // background and the neon frame
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#160a0b");
  bg.addColorStop(1, "#050304");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W / 2, 640, 40, W / 2, 640, 620);
  glow.addColorStop(0, "rgba(255,45,26,0.22)");
  glow.addColorStop(1, "rgba(255,45,26,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.shadowColor = "rgba(255,45,26,0.9)";
  ctx.shadowBlur = 40;
  ctx.strokeStyle = "#ff3b2a";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(36, 36, W - 72, H - 72, 48);
  ctx.stroke();
  ctx.restore();

  // top row: wordmark + "Collector"
  const wmW = 330;
  ctx.drawImage(wordmark, 96, 104, wmW, (wordmark.height / wordmark.width) * wmW);
  ctx.font = '800 30px "Archivo"';
  const tag = "COLLECTOR";
  const tagW = ctx.measureText(tag).width + 56;
  ctx.strokeStyle = "rgba(255,45,26,0.6)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(W - 96 - tagW, 108, tagW, 64, 10);
  ctx.stroke();
  ctx.fillStyle = "#ff5a48";
  ctx.textBaseline = "middle";
  ctx.fillText(tag, W - 96 - tagW + 28, 141);

  // the mark
  ctx.save();
  ctx.shadowColor = "rgba(255,45,26,0.85)";
  ctx.shadowBlur = 50;
  // Pedido 25: with the badge row the emblem gives up 60 px, and everything under it moves up.
  const lift = face.badges ? 60 : 0;
  const mW = 520 - lift;
  if (logo) {
    // Fitted inside the same 520×520 square, keeping its proportions.
    const k = Math.min(mW / logo.width, mW / logo.height);
    const w = logo.width * k;
    const h = logo.height * k;
    ctx.shadowBlur = 30;
    ctx.drawImage(logo, (W - w) / 2, 250 + (mW - h) / 2, w, h);
  } else ctx.drawImage(mark, (W - mW) / 2, 250, mW, mW);
  ctx.restore();

  // handle
  ctx.fillStyle = "#f6f1f1";
  ctx.textBaseline = "alphabetic";
  // One line each, always: measured at the largest size, then scaled down to the exact width.
  const room = W - 192;
  const fitted = (text: string, weight: number, max: number) => {
    ctx.font = `${weight} ${max}px "Archivo"`;
    const size = Math.min(max, Math.floor((max * room) / ctx.measureText(text).width));
    ctx.font = `${weight} ${size}px "Archivo"`;
    return size;
  };
  const handle = `@${face.handle}`.toUpperCase();
  const name = face.display_name?.trim();
  if (name) {
    const nameSize = fitted(name.toUpperCase(), 900, 104);
    ctx.fillText(name.toUpperCase(), 96, 900 - lift);
    ctx.fillStyle = "#b8aeaf";
    // The @handle stays smaller than the name: at most 60% of it.
    fitted(handle, 800, Math.min(46, Math.floor(nameSize * 0.6)));
    ctx.fillText(handle, 96, 962 - lift);
  } else {
    fitted(handle, 900, 112);
    ctx.fillText(handle, 96, 930 - lift);
  }

  // details
  let y = 1020 - lift;
  for (const [k, v] of cardRows(face)) {
    ctx.font = '800 26px "Archivo"';
    ctx.fillStyle = "#968c8d";
    ctx.fillText(k.toUpperCase().split("").join(" "), 96, y);
    ctx.font = '400 40px "JetBrains Mono"';
    ctx.fillStyle = "#f6f1f1";
    const lines = wrap(ctx, v, W - 96 - 380);
    lines.forEach((l, i) => ctx.fillText(l, 380, y + i * 50));
    y += 70 + (lines.length - 1) * 50;
  }

  // Pedido 25: the badge row, between the details and the footer. The rows above don't move;
  // the footer goes down a little only when the details ran long.
  let footerY = H - 92;
  if (face.badges) {
    const top = y - 70 + 34;
    const S = Math.max(28, Math.min(84, H - 64 - 44 - top));
    footerY = Math.min(H - 64, Math.max(footerY, top + S + 44));
    if (!face.badges.length) {
      ctx.font = '400 26px "Space Grotesk", "JetBrains Mono"';
      ctx.fillStyle = "#968c8d";
      ctx.textBaseline = "middle";
      ctx.fillText("Visit us at a card show to unlock badges", 96, top + S / 2);
      ctx.textBaseline = "alphabetic";
    } else {
      shownBadges.forEach((b, i) => {
        drawBadge(ctx, b, badgeImgs[i], 96 + i * (S + 16), top, S);
      });
      const more = face.badges.length - shownBadges.length;
      if (more > 0) {
        ctx.font = `400 ${Math.round(S * 0.44)}px "JetBrains Mono"`;
        ctx.fillStyle = "#968c8d";
        ctx.textBaseline = "middle";
        ctx.fillText(`+${more}`, 96 + shownBadges.length * (S + 16) + 4, top + S / 2);
        ctx.textBaseline = "alphabetic";
      }
    }
  }

  // footer
  ctx.font = '400 32px "JetBrains Mono"';
  ctx.fillStyle = "#ff5a48";
  ctx.textAlign = "center";
  ctx.fillText("scammycollectors.com", W / 2, footerY);

  return new Promise((resolve, reject) =>
    c.toBlob((b) => (b ? resolve(b) : reject(new Error("Couldn't make the image."))), "image/png"),
  );
}

/** One badge: the event's picture, round with a soft shadow; or the red seal ("hit" tone). */
function drawBadge(
  ctx: CanvasRenderingContext2D,
  b: BadgeFace,
  img: HTMLImageElement | null,
  x: number,
  y: number,
  S: number,
) {
  const cx = x + S / 2;
  const cy = y + S / 2;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, S / 2, 0, Math.PI * 2);
  if (img) {
    ctx.shadowColor = "rgba(0,0,0,0.55)";
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 3;
    ctx.fillStyle = "#000";
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.clip();
    // object-fit: cover
    const k = Math.max(S / img.naturalWidth, S / img.naturalHeight);
    const w = img.naturalWidth * k;
    const h = img.naturalHeight * k;
    ctx.drawImage(img, cx - w / 2, cy - h / 2, w, h);
    ctx.restore();
    return;
  }
  ctx.shadowColor = "rgba(232,40,30,0.3)";
  ctx.shadowBlur = 14;
  ctx.fillStyle = "rgba(0,0,0,0.6)";
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.strokeStyle = "rgba(232,40,30,0.55)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#f6f1f1";
  ctx.font = `800 ${Math.round(S * 0.28)}px "Archivo"`;
  ctx.fillText(badgeShortName(b.name), cx, cy - S * 0.1);
  ctx.fillStyle = "#ff5a48";
  ctx.font = `400 ${Math.round(S * 0.15)}px "JetBrains Mono"`;
  ctx.fillText(b.when, cx, cy + S * 0.2);
  ctx.restore();
}

/** Saves the PNG on the visitor's device. */
export async function downloadCollectorCard(face: CardFace) {
  const blob = await collectorCardPng(face);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `scammy-collector-${face.handle}.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
