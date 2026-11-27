import * as THREE from "three";
import {
  ASPECT_MAX,
  ASPECT_MIN,
  BACK_TURN,
  cardFormatSpec,
  isOtherSide,
  type CardFormat,
} from "@/lib/cardFormats";
import { cleanCardImage } from "@/lib/photoTrim";

/**
 * Geometria e materiais partilhados da carta 3D. Extraído do TradingCard3D
 * original para que este e a cena do vault construam exatamente a mesma
 * carta a partir de uma só fonte de verdade — nunca duplicar esta lógica.
 */

/** Base size of a raw portrait card; the long edge is kept at CARD_HEIGHT for every piece. */
export const CARD_WIDTH = 2.66;
export const CARD_HEIGHT = 3.9;
export const BASE_SCALE = 0.58;

export function roundedCardShape(width: number, height: number, radius: number): THREE.Shape {
  const halfWidth = width / 2;
  const halfHeight = height / 2;
  const shape = new THREE.Shape();

  shape.moveTo(-halfWidth + radius, -halfHeight);
  shape.lineTo(halfWidth - radius, -halfHeight);
  shape.quadraticCurveTo(halfWidth, -halfHeight, halfWidth, -halfHeight + radius);
  shape.lineTo(halfWidth, halfHeight - radius);
  shape.quadraticCurveTo(halfWidth, halfHeight, halfWidth - radius, halfHeight);
  shape.lineTo(-halfWidth + radius, halfHeight);
  shape.quadraticCurveTo(-halfWidth, halfHeight, -halfWidth, halfHeight - radius);
  shape.lineTo(-halfWidth, -halfHeight + radius);
  shape.quadraticCurveTo(-halfWidth, -halfHeight, -halfWidth + radius, -halfHeight);

  return shape;
}

export function normalizeUvs(geometry: THREE.ShapeGeometry, width: number, height: number) {
  const positions = geometry.getAttribute("position");
  const uvs = geometry.getAttribute("uv");

  for (let index = 0; index < positions.count; index += 1) {
    const x = positions.getX(index);
    const y = positions.getY(index);
    uvs.setXY(index, x / width + 0.5, y / height + 0.5);
  }

  uvs.needsUpdate = true;
}

/**
 * What this GPU/device can take: texture size capped at 4096 (2048 on touch or low-memory
 * devices, where a few 4K textures are enough to get the tab killed), anisotropy at 8.
 */
export function textureLimits(renderer: THREE.WebGLRenderer) {
  const lowEnd =
    window.matchMedia("(pointer: coarse)").matches ||
    ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) <= 4;
  return {
    maxAnisotropy: Math.min(renderer.capabilities.getMaxAnisotropy(), 8),
    maxTextureSize: Math.min(renderer.capabilities.maxTextureSize, lowEnd ? 2048 : 4096),
  };
}

export type TextureLimits = ReturnType<typeof textureLimits>;

/**
 * Loads a card face; `onReady` fires once the image is in, without any transparent scanner
 * margin (Pedido 29: it showed as a black frame) and scaled down to the limit — so the card's
 * proportion comes from the opaque part.
 */
export function loadCardTexture(
  loader: THREE.TextureLoader,
  url: string,
  limits: TextureLimits,
  onReady: (texture: THREE.Texture) => void,
): THREE.Texture {
  const texture = loader.load(url, () => {
    const img = texture.image as HTMLImageElement;
    // Pedido 30: the same clean-up as the uploader (margin, scanner bed, crooked card).
    const clean = cleanCardImage(img);
    const scale = Math.min(1, limits.maxTextureSize / Math.max(clean.width, clean.height));
    if (scale < 1 || clean.image !== img) {
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(clean.width * scale);
      canvas.height = Math.round(clean.height * scale);
      canvas.getContext("2d")?.drawImage(clean.image, 0, 0, canvas.width, canvas.height);
      (texture as THREE.Texture).image = canvas;
      texture.needsUpdate = true;
    }
    onReady(texture);
  });
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = limits.maxAnisotropy;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  return texture;
}

/**
 * Fills the face without stretching: crops the overflow evenly, like CSS object-fit: cover.
 * With `turnIfOtherSide`, a photo the other way round from the face turns BACK_TURN first and
 * is covered with its proportion swapped (Pedido 28).
 */
function coverFit(texture: THREE.Texture, faceAspect: number, turnIfOtherSide = false) {
  const img = texture.image as { width: number; height: number } | undefined;
  if (!img?.width || !img.height) return;
  const turn = turnIfOtherSide && isOtherSide(img.width / img.height, faceAspect);
  const imageAspect = turn ? img.height / img.width : img.width / img.height;
  const rx = imageAspect > faceAspect ? faceAspect / imageAspect : 1;
  const ry = imageAspect > faceAspect ? 1 : imageAspect / faceAspect;
  // Scaled and turned about the middle, so the crop stays centred with no offset. Repeat is in
  // the photo's own axes, which a 90° turn swaps.
  texture.center.set(0.5, 0.5);
  texture.rotation = turn ? BACK_TURN : 0;
  texture.repeat.set(turn ? ry : rx, turn ? rx : ry);
  texture.offset.set(0, 0);
}

export type CardMeshOptions = {
  loader: THREE.TextureLoader;
  limits: TextureLimits;
  frontSrc: string;
  backSrc: string;
  /** Carta deitada: até a frente carregar, a malha é larga em vez de alta. */
  landscape?: boolean;
  /** Espessura e cantos vêm do CARD_FORMATS. */
  format?: CardFormat;
  /** Acabamento da frente; por omissão o do TradingCard3D. */
  frontFinish?: { roughness?: number; clearcoatRoughness?: number };
};

export type CardMeshHandle = {
  group: THREE.Group;
  body: THREE.Mesh;
  front: THREE.Mesh;
  back: THREE.Mesh;
  dispose: () => void;
};

/**
 * Constrói uma instância completa da carta (corpo + frente + verso). A proporção segue a imagem
 * da frente (limitada a ASPECT_MIN..ASPECT_MAX), com o lado maior sempre em CARD_HEIGHT; até ela
 * carregar, usa a carta normal de pé ou deitada. O verso ajusta-se à frente sem esticar e, se
 * estiver do outro lado, roda 90° (BACK_TURN) para cobrir a face inteira.
 */
export function buildCardMesh({
  loader,
  limits,
  frontSrc,
  backSrc,
  landscape = false,
  format = "raw",
  frontFinish,
}: CardMeshOptions): CardMeshHandle {
  const spec = cardFormatSpec(format);
  const group = new THREE.Group();

  const edgeMaterial = new THREE.MeshPhysicalMaterial({
    // preto mate, para desaparecer contra a moldura Topps
    color: 0x0a0a0c,
    metalness: 0,
    roughness: 0.85,
    clearcoat: 0,
    transparent: true,
  });
  const frontMaterial = new THREE.MeshPhysicalMaterial({
    roughness: 0.3,
    metalness: 0.02,
    clearcoat: 0.72,
    clearcoatRoughness: 0.22,
    side: THREE.FrontSide,
    transparent: true,
    ...frontFinish,
  });
  const backMaterial = new THREE.MeshPhysicalMaterial({
    roughness: 0.38,
    metalness: 0.01,
    clearcoat: 0.54,
    clearcoatRoughness: 0.31,
    side: THREE.FrontSide,
    transparent: true,
  });

  const body = new THREE.Mesh(new THREE.BufferGeometry(), edgeMaterial);
  const front = new THREE.Mesh(new THREE.BufferGeometry(), frontMaterial);
  const back = new THREE.Mesh(new THREE.BufferGeometry(), backMaterial);
  back.rotation.y = Math.PI;
  group.add(body, front, back);

  let faceAspect = landscape ? CARD_HEIGHT / CARD_WIDTH : CARD_WIDTH / CARD_HEIGHT;

  const reshape = (aspect: number) => {
    faceAspect = THREE.MathUtils.clamp(aspect, ASPECT_MIN, ASPECT_MAX);
    const width = faceAspect <= 1 ? CARD_HEIGHT * faceAspect : CARD_HEIGHT;
    const height = faceAspect <= 1 ? CARD_HEIGHT : CARD_HEIGHT / faceAspect;
    const short = Math.min(width, height);
    const depth = spec.depthRatio * short;
    const shape = roundedCardShape(width, height, spec.cornerRadius * short);

    const bodyGeometry = new THREE.ExtrudeGeometry(shape, {
      depth,
      // sem chanfro: o bevel criava um halo de luz a contornar a carta
      bevelEnabled: false,
      curveSegments: 16,
      steps: 1,
    });
    bodyGeometry.translate(0, 0, -depth / 2);
    const faceGeometry = new THREE.ShapeGeometry(shape, 48);
    normalizeUvs(faceGeometry, width, height);

    for (const mesh of [body, front, back]) mesh.geometry.dispose();
    body.geometry = bodyGeometry;
    front.geometry = faceGeometry;
    back.geometry = faceGeometry.clone();
    front.position.z = depth / 2 + 0.0016;
    back.position.z = -depth / 2 - 0.0016;
  };
  reshape(faceAspect);

  const backTexture = loadCardTexture(loader, backSrc, limits, (t) =>
    coverFit(t, faceAspect, true),
  );
  const frontTexture = loadCardTexture(loader, frontSrc, limits, (t) => {
    const img = t.image as { width: number; height: number };
    reshape(img.width / img.height);
    coverFit(t, faceAspect);
    coverFit(backTexture, faceAspect, true);
  });
  frontMaterial.map = frontTexture;
  backMaterial.map = backTexture;

  const dispose = () => {
    frontTexture.dispose();
    backTexture.dispose();
    for (const mesh of [body, front, back]) mesh.geometry.dispose();
    frontMaterial.dispose();
    backMaterial.dispose();
    edgeMaterial.dispose();
  };

  return { group, body, front, back, dispose };
}

export type CardLights = {
  hemi: THREE.HemisphereLight;
  key: THREE.DirectionalLight;
  fill: THREE.DirectionalLight;
  rim: THREE.PointLight;
};

export type CardLightLevels = { hemi: number; key: number; fill: number; fillColor: number };

/** Regista as luzes afinadas da carta na cena e devolve as referências. Por omissão, as do TradingCard3D. */
export function createCardLights(
  scene: THREE.Scene,
  {
    hemi: hemiI = 1.65,
    key: keyI = 3.8,
    fill: fillI = 1.05,
    fillColor = 0xbcd4ff,
  }: Partial<CardLightLevels> = {},
): CardLights {
  const hemi = new THREE.HemisphereLight(0xffffff, 0x16161a, hemiI);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(0xffffff, keyI);
  key.position.set(4.8, 6.2, 8);
  scene.add(key);

  const fill = new THREE.DirectionalLight(fillColor, fillI);
  fill.position.set(-4, 0.5, 5);
  scene.add(fill);

  const rim = new THREE.PointLight(0xff221c, 8.5, 12, 2);
  rim.position.set(-3.8, -1.5, -2.5);
  scene.add(rim);

  return { hemi, key, fill, rim };
}

/** Câmara partilhada; cada consumidor ajusta o seu próprio position.z responsivo. */
export function createCardCamera(aspect: number): THREE.PerspectiveCamera {
  const camera = new THREE.PerspectiveCamera(31, aspect, 0.1, 100);
  camera.position.set(0, 0, 8.2);
  return camera;
}
