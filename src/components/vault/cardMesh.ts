import * as THREE from "three";

/**
 * Geometria e materiais partilhados da carta 3D. Extraído do TradingCard3D
 * original para que este e a cena do vault construam exatamente a mesma
 * carta a partir de uma só fonte de verdade — nunca duplicar esta lógica.
 */

export const CARD_WIDTH = 2.66;
export const CARD_HEIGHT = 3.9;
export const CARD_DEPTH = 0.018;
export const CORNER_RADIUS = 0.022;
export const BASE_SCALE = 0.58;

export function roundedCardShape(width = CARD_WIDTH, height = CARD_HEIGHT): THREE.Shape {
  const halfWidth = width / 2;
  const halfHeight = height / 2;
  const radius = CORNER_RADIUS;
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

export function normalizeUvs(
  geometry: THREE.ShapeGeometry,
  width = CARD_WIDTH,
  height = CARD_HEIGHT,
) {
  const positions = geometry.getAttribute("position");
  const uvs = geometry.getAttribute("uv");

  for (let index = 0; index < positions.count; index += 1) {
    const x = positions.getX(index);
    const y = positions.getY(index);
    uvs.setXY(index, x / width + 0.5, y / height + 0.5);
  }

  uvs.needsUpdate = true;
}

export function loadCardTexture(
  loader: THREE.TextureLoader,
  url: string,
  maxAnisotropy: number,
): THREE.Texture {
  const texture = loader.load(url);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(maxAnisotropy, 8);
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  return texture;
}

export type CardMeshOptions = {
  loader: THREE.TextureLoader;
  maxAnisotropy: number;
  frontSrc: string;
  backSrc: string;
  /** Carta deitada: largura e altura trocam; a textura não roda, só a mapeia no retângulo largo. */
  landscape?: boolean;
};

export type CardMeshHandle = {
  group: THREE.Group;
  body: THREE.Mesh;
  front: THREE.Mesh;
  back: THREE.Mesh;
  dispose: () => void;
};

/** Constrói uma instância completa da carta (corpo + frente + verso). */
export function buildCardMesh({
  loader,
  maxAnisotropy,
  frontSrc,
  backSrc,
  landscape = false,
}: CardMeshOptions): CardMeshHandle {
  const group = new THREE.Group();

  const width = landscape ? CARD_HEIGHT : CARD_WIDTH;
  const height = landscape ? CARD_WIDTH : CARD_HEIGHT;
  const shape = roundedCardShape(width, height);
  const bodyGeometry = new THREE.ExtrudeGeometry(shape, {
    depth: CARD_DEPTH,
    // sem chanfro: o bevel criava um halo de luz a contornar a carta
    bevelEnabled: false,
    curveSegments: 16,
    steps: 1,
  });
  bodyGeometry.translate(0, 0, -CARD_DEPTH / 2);

  const edgeMaterial = new THREE.MeshPhysicalMaterial({
    // preto mate, para desaparecer contra a moldura Topps
    color: 0x0a0a0c,
    metalness: 0,
    roughness: 0.85,
    clearcoat: 0,
    transparent: true,
  });
  const body = new THREE.Mesh(bodyGeometry, edgeMaterial);
  group.add(body);

  const frontTexture = loadCardTexture(loader, frontSrc, maxAnisotropy);
  const backTexture = loadCardTexture(loader, backSrc, maxAnisotropy);
  const faceGeometry = new THREE.ShapeGeometry(shape, 48);
  normalizeUvs(faceGeometry, width, height);

  const frontMaterial = new THREE.MeshPhysicalMaterial({
    map: frontTexture,
    roughness: 0.3,
    metalness: 0.02,
    clearcoat: 0.72,
    clearcoatRoughness: 0.22,
    side: THREE.FrontSide,
    transparent: true,
  });
  const backMaterial = new THREE.MeshPhysicalMaterial({
    map: backTexture,
    roughness: 0.38,
    metalness: 0.01,
    clearcoat: 0.54,
    clearcoatRoughness: 0.31,
    side: THREE.FrontSide,
    transparent: true,
  });

  const front = new THREE.Mesh(faceGeometry, frontMaterial);
  front.position.z = CARD_DEPTH / 2 + 0.0016;
  group.add(front);

  const backGeometry = faceGeometry.clone();
  const back = new THREE.Mesh(backGeometry, backMaterial);
  back.position.z = -CARD_DEPTH / 2 - 0.0016;
  back.rotation.y = Math.PI;
  group.add(back);

  const dispose = () => {
    frontTexture.dispose();
    backTexture.dispose();
    faceGeometry.dispose();
    backGeometry.dispose();
    bodyGeometry.dispose();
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

/** Regista as luzes afinadas da carta na cena e devolve as referências. */
export function createCardLights(scene: THREE.Scene): CardLights {
  const hemi = new THREE.HemisphereLight(0xffffff, 0x16161a, 1.65);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(0xffffff, 3.8);
  key.position.set(4.8, 6.2, 8);
  scene.add(key);

  const fill = new THREE.DirectionalLight(0xbcd4ff, 1.05);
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
