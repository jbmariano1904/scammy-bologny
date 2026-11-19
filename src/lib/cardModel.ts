import * as THREE from "three";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import { supabase } from "@/integrations/supabase/client";
import { resolveImage, type Card } from "@/lib/cards";
import { loadImage } from "@/lib/imageUpload";
import { normalizeUvs } from "@/components/vault/cardMesh";

/**
 * "View on your desk" (Pedido 24): the card as a .glb, real size, made in the admin's browser with
 * three's GLTFExporter — same idea as the Wallet image (Pedido 23). Plain MeshStandardMaterial
 * (no custom shaders: phone AR viewers don't run them), JPG textures up to 2048 px, the photo
 * cover-fitted to the card's real size. Without a back photo, the back is dark with the Scammy
 * mark. Square corners. The card rests on its bottom edge, leaning back ~12° as on a stand, facing
 * +Z, so walking round it shows the back.
 *
 * Sizes are the real ones, in metres, for AR only — the vault keeps its own (cardFormats.ts).
 */
const SIZES = {
  raw: { w: 0.0635, h: 0.0889, d: 0.00043 },
  slab: { w: 0.0795, h: 0.1356, d: 0.0064 }, // PSA slab
} as const;
const MAX_TEXTURE = 2048;
const LEAN = (12 * Math.PI) / 180;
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

/** The photo cover-fitted to the card's real proportion, long edge ≤ 2048 px. */
function faceCanvas(img: HTMLImageElement, aspect: number): HTMLCanvasElement {
  const long = Math.min(MAX_TEXTURE, Math.max(img.naturalWidth, img.naturalHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(aspect >= 1 ? long : long * aspect);
  canvas.height = Math.round(aspect >= 1 ? long / aspect : long);
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  const s = Math.max(canvas.width / img.naturalWidth, canvas.height / img.naturalHeight);
  const w = img.naturalWidth * s;
  const h = img.naturalHeight * s;
  ctx.drawImage(img, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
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

function texture(canvas: HTMLCanvasElement): THREE.Texture {
  const t = new THREE.CanvasTexture(canvas);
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
  const back = backImg ? faceCanvas(backImg, aspect) : await plainBack(aspect);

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
  const bodyMesh = new THREE.Mesh(body, edge);
  const frontMesh = new THREE.Mesh(face, frontMat);
  frontMesh.position.z = size.d / 2 + lift;
  const backMesh = new THREE.Mesh(face.clone(), backMat);
  backMesh.rotation.y = Math.PI;
  backMesh.position.z = -size.d / 2 - lift;
  card.add(bodyMesh, frontMesh, backMesh);
  // Rests on the back of its bottom edge and leans back, like on a stand.
  card.position.set(0, size.h / 2, size.d / 2);
  const stand = new THREE.Group();
  stand.name = "stand";
  stand.rotation.x = -LEAN;
  stand.add(card);
  const scene = new THREE.Scene();
  scene.add(stand);

  const result = await new GLTFExporter().parseAsync(scene, { binary: true });
  for (const m of [edge, frontMat, backMat]) {
    m.map?.dispose();
    m.dispose();
  }
  body.dispose();
  face.dispose();
  return new Blob([result as ArrayBuffer], { type: "model/gltf-binary" });
}

/** Builds, uploads (card-models/<card_id>.glb, overwriting) and stores the URL on the card. */
export async function generateCardModel(c: Source): Promise<string> {
  if (!canHaveModel(c)) throw new Error("No 3D model for this piece");
  const blob = await buildCardModel(c);
  const path = `${c.id}.glb`;
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, blob, { upsert: true, contentType: "model/gltf-binary", cacheControl: "300" });
  if (error) throw error;
  const url = `${supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl}?v=${Date.now()}`;
  const { error: saveError } = await supabase
    .from("cards")
    .update({ model_url: url })
    .eq("id", c.id);
  if (saveError) throw saveError;
  return url;
}
