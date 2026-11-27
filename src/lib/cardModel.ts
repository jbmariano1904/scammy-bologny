import * as THREE from "three";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { supabase } from "@/integrations/supabase/client";
import { resolveImage, type Card } from "@/lib/cards";
import { loadImage } from "@/lib/imageUpload";
import { normalizeUvs } from "@/components/vault/cardMesh";
import { STAND_MATERIAL } from "@/lib/arViewer";
import { BACK_TURN, isOtherSide } from "@/lib/cardFormats";
import { cleanCardImage } from "@/lib/photoTrim";

/**
 * "View on your desk" (Pedido 24): the card as a .glb, real size, made in the admin's browser with
 * three's GLTFExporter — same idea as the Wallet image (Pedido 23). Plain MeshStandardMaterial
 * (no custom shaders: phone AR viewers don't run them), JPG textures up to 2048 px, the photo
 * cover-fitted to the card's real size. Without a back photo, the back is dark with the Scammy
 * mark. Square corners. The card stands in a clear acrylic stand (base on y = 0), leaning back 12°,
 * facing +Z. The stand is only for AR: the on-screen 3D view hides it.
 *
 * Sizes are the real ones, in metres, for AR only — the vault keeps its own (cardFormats.ts).
 */
const SIZES = {
  raw: { w: 0.0635, h: 0.0889, d: 0.00043 },
  slab: { w: 0.0795, h: 0.1356, d: 0.0064 }, // PSA slab
} as const;
const MAX_TEXTURE = 2048;
const LEAN = (12 * Math.PI) / 180;
/** The acrylic stand (AR only): about 70 x 25 x 6 mm, wider for a slab; the card sits 2 mm deep in its slot. */
const STAND = { w: 0.07, d: 0.025, h: 0.006, sink: 0.002 };
const STAND_OPACITY = 0.32;
const BUCKET = "card-models";

type Source = Pick<
  Card,
  | "id"
  | "category"
  | "image_url"
  | "scan_front_url"
  | "scan_back_url"
  | "extra_images"
  | "card_format"
  | "orientation"
>;

/** Same photos as the vault: the scan first, then the listing photo / first extra image. */
export const modelFront = (c: Pick<Card, "scan_front_url" | "image_url">) =>
  c.scan_front_url || c.image_url || "";
export const modelBack = (c: Pick<Card, "scan_back_url" | "extra_images">) =>
  c.scan_back_url || c.extra_images?.[0] || "";
/** What the model is made from; a change in any of these means a new model. */
export const modelSources = (c: Omit<Source, "id" | "category">) =>
  [modelFront(c), modelBack(c), c.card_format, c.orientation].join("|");
/** Boxes stay out of this (Pedido 24). */
export const canHaveModel = (c: Pick<Card, "category" | "image_url" | "scan_front_url">) =>
  c.category !== "boxes-cases" && !!modelFront(c);

export function modelSize(c: Pick<Card, "card_format" | "orientation">) {
  const s = c.card_format === "slab" ? SIZES.slab : SIZES.raw;
  return c.orientation === "landscape" && c.card_format !== "slab" ? { ...s, w: s.h, h: s.w } : s;
}

/**
 * The photo, cleaned like everywhere else (no transparent margin or scanner bed, a crooked card
 * straightened: Pedidos 29–30),
 * cover-fitted to the card's real proportion, long edge ≤ 2048 px. With
 * `turnIfOtherSide`, a photo the other way round from the card turns 90° first, the same way as
 * in the vault (Pedido 28).
 */
function faceCanvas(img: HTMLImageElement, aspect: number, turnIfOtherSide = false) {
  const clean = cleanCardImage(img);
  const iw = clean.width;
  const ih = clean.height;
  const turn = turnIfOtherSide && isOtherSide(iw / ih, aspect);
  const long = Math.min(MAX_TEXTURE, Math.max(iw, ih));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(aspect >= 1 ? long : long * aspect);
  canvas.height = Math.round(aspect >= 1 ? long / aspect : long);
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  const s = turn
    ? Math.max(canvas.width / ih, canvas.height / iw)
    : Math.max(canvas.width / iw, canvas.height / ih);
  ctx.translate(canvas.width / 2, canvas.height / 2);
  // Canvas angles go clockwise (y down), three's texture rotation anticlockwise: hence the minus.
  if (turn) ctx.rotate(-BACK_TURN);
  ctx.drawImage(clean.image, (-iw * s) / 2, (-ih * s) / 2, iw * s, ih * s);
  return canvas;
}

/** No back photo: near-black with the Scammy mark, small, in the middle. */
async function plainBack(aspect: number): Promise<HTMLCanvasElement> {
  const h = 1024;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(h * aspect);
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#0e0909";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const glow = ctx.createRadialGradient(
    canvas.width / 2,
    h / 2,
    10,
    canvas.width / 2,
    h / 2,
    h * 0.5,
  );
  glow.addColorStop(0, "rgba(232, 40, 30, 0.16)");
  glow.addColorStop(1, "rgba(232, 40, 30, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  try {
    const mark = await loadImage("/brand/scammy-mark.png");
    const mw = canvas.width * 0.28;
    const mh = (mw * mark.naturalHeight) / mark.naturalWidth;
    ctx.drawImage(mark, (canvas.width - mw) / 2, (h - mh) / 2, mw, mh);
  } catch {
    // no mark: the plain dark back is fine
  }
  return canvas;
}

/**
 * Power-of-two copy (e.g. 1024 x 2048), stretched: the UVs map the whole face, so it looks the
 * same on the card. Non-power-of-two textures with mipmaps are a known way to make some phone AR
 * viewers give up on a model.
 */
function toPowerOfTwo(src: HTMLCanvasElement): HTMLCanvasElement {
  const pot = (n: number) => Math.min(MAX_TEXTURE, Math.max(256, 2 ** Math.round(Math.log2(n))));
  const canvas = document.createElement("canvas");
  canvas.width = pot(src.width);
  canvas.height = pot(src.height);
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(src, 0, 0, canvas.width, canvas.height);
  return canvas;
}

function texture(source: HTMLCanvasElement): THREE.Texture {
  const t = new THREE.CanvasTexture(toPowerOfTwo(source));
  t.colorSpace = THREE.SRGBColorSpace;
  t.userData.mimeType = "image/jpeg"; // GLTFExporter embeds it as JPG
  return t;
}

/** Builds the scene and exports it as a binary glTF. */
export async function buildCardModel(c: Omit<Source, "id" | "category">): Promise<Blob> {
  const size = modelSize(c);
  const aspect = size.w / size.h;
  const front = faceCanvas(await loadImage(resolveImage(modelFront(c))), aspect);
  const backUrl = modelBack(c);
  const backImg = backUrl ? await loadImage(resolveImage(backUrl)).catch(() => null) : null;
  const back = backImg ? faceCanvas(backImg, aspect, true) : await plainBack(aspect);

  // Square corners (the vault's rounded ones stay in cardMesh/cardFormats).
  const shape = new THREE.Shape()
    .moveTo(-size.w / 2, -size.h / 2)
    .lineTo(size.w / 2, -size.h / 2)
    .lineTo(size.w / 2, size.h / 2)
    .lineTo(-size.w / 2, size.h / 2)
    .closePath();
  const body = new THREE.ExtrudeGeometry(shape, {
    depth: size.d,
    bevelEnabled: false,
    curveSegments: 12,
  });
  body.translate(0, 0, -size.d / 2);
  body.deleteAttribute("uv"); // the edge has no texture: no unused UVs in the file
  // Indexed like the faces (ExtrudeGeometry comes without indices).
  const edgeGeometry = mergeVertices(body);
  const face = new THREE.ShapeGeometry(shape, 24);
  normalizeUvs(face, size.w, size.h);

  const finish = { metalness: 0.05, roughness: 0.35 };
  const edge = new THREE.MeshStandardMaterial({ color: 0x0a0a0c, metalness: 0, roughness: 0.8 });
  const frontMat = new THREE.MeshStandardMaterial({
    ...finish,
    map: texture(front),
    name: "front",
  });
  const backMat = new THREE.MeshStandardMaterial({ ...finish, map: texture(back), name: "back" });

  const lift = Math.max(size.d * 0.02, 0.00002); // faces just off the edge, no z-fighting
  const card = new THREE.Group();
  card.name = "card";
  const bodyMesh = new THREE.Mesh(edgeGeometry, edge);
  const frontMesh = new THREE.Mesh(face, frontMat);
  frontMesh.position.z = size.d / 2 + lift;
  const backMesh = new THREE.Mesh(face.clone(), backMat);
  backMesh.rotation.y = Math.PI;
  backMesh.position.z = -size.d / 2 - lift;
  card.add(bodyMesh, frontMesh, backMesh);
  // Rests on the back of its bottom edge and leans back 12°, in the stand's slot.
  card.position.set(0, size.h / 2, size.d / 2);
  const lean = new THREE.Group();
  lean.name = "lean";
  lean.rotation.x = -LEAN;
  lean.position.y = STAND.h - STAND.sink;
  lean.add(card);

  // Clear acrylic stand, base on y = 0, with a slot the width of the card. Its own node and
  // material ("stand"), so the on-screen 3D view can hide it and AR can show it.
  const standW = Math.max(STAND.w, size.w + 0.008);
  const standD = Math.max(STAND.d, size.d + 0.018);
  const acrylic = new THREE.MeshStandardMaterial({
    name: STAND_MATERIAL,
    color: 0xdfe8ee,
    metalness: 0,
    roughness: 0.06,
    transparent: true,
    opacity: STAND_OPACITY,
  });
  const slotMat = new THREE.MeshStandardMaterial({
    name: STAND_MATERIAL + "-slot",
    color: 0x0a0a0c,
    metalness: 0,
    roughness: 0.5,
    transparent: true,
    opacity: 0.6,
  });
  const baseGeometry = new THREE.BoxGeometry(standW, STAND.h, standD);
  const slotGeometry = new THREE.BoxGeometry(size.w + 0.002, 0.0004, size.d + 0.0008);
  // Untextured: no UVs in the file.
  baseGeometry.deleteAttribute("uv");
  slotGeometry.deleteAttribute("uv");
  const base = new THREE.Mesh(baseGeometry, acrylic);
  base.position.y = STAND.h / 2;
  const slot = new THREE.Mesh(slotGeometry, slotMat);
  slot.position.set(0, STAND.h + 0.0002, size.d / 2);
  const standNode = new THREE.Group();
  standNode.name = "acrylic-stand";
  standNode.add(base, slot);

  const scene = new THREE.Scene();
  scene.add(lean, standNode);

  const result = await new GLTFExporter().parseAsync(scene, { binary: true });
  baseGeometry.dispose();
  slotGeometry.dispose();
  for (const m of [edge, frontMat, backMat, acrylic, slotMat]) {
    m.map?.dispose();
    m.dispose();
  }
  body.dispose();
  edgeGeometry.dispose();
  face.dispose();
  return new Blob([result as ArrayBuffer], { type: "model/gltf-binary" });
}

/**
 * Builds, uploads and stores the URL on the card. The version is in the file name
 * (card-models/<card_id>-<version>.glb), not in a query string: Scene Viewer may want the URL to
 * end in .glb. Once the card points at the new file, its older files are deleted.
 */
export async function generateCardModel(c: Source): Promise<string> {
  if (!canHaveModel(c)) throw new Error("No 3D model for this piece");
  const blob = await buildCardModel(c);
  const path = `${c.id}-${Date.now()}.glb`;
  const storage = supabase.storage.from(BUCKET);
  const { error } = await storage.upload(path, blob, {
    contentType: "model/gltf-binary",
    cacheControl: "31536000", // a new version is a new file
  });
  if (error) throw error;
  const url = storage.getPublicUrl(path).data.publicUrl;
  const { error: saveError } = await supabase
    .from("cards")
    .update({ model_url: url })
    .eq("id", c.id);
  if (saveError) throw saveError;
  // Best-effort: a leftover file is harmless, it's just no longer linked.
  const { data: files } = await storage.list("", { search: c.id, limit: 100 });
  const old = (files ?? []).map((f) => f.name).filter((n) => n.startsWith(c.id) && n !== path);
  if (old.length) await storage.remove(old);
  return url;
}
