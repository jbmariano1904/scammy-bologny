import { useEffect, useRef, type RefObject } from "react";
import * as THREE from "three";
import { RectAreaLightUniformsLib } from "three/examples/jsm/lights/RectAreaLightUniformsLib.js";
import { EffectComposer, RenderPass, EffectPass, BloomEffect, BlendFunction } from "postprocessing";

const LOGO_TEXTURE_URL = "/brand/scammy-mark.webp";

/**
 * Background: a real room (back wall + floor lit by RectAreaLight panels) so the
 * logo reads as photographed rather than pasted over a glow, plus a low-intensity,
 * luminance-thresholded bloom pass so only the brightest specular hits on the
 * metal itself bleed light — the room gives the space, the bloom gives the sheen.
 * Picked over a reflective-floor and a disc-behind-the-logo bloom alternative
 * during the SPEC-landing-completa.md investigation step.
 *
 * Nothing in the room moves, so its meshes live on ROOM_LAYER only: they're drawn once into a
 * texture (see drawRoom) that every frame shows as the background. Lights sit on every layer,
 * so the logo keeps exactly the same lighting.
 */
const ROOM_LAYER = 1;

function createRoom(scene: THREE.Scene) {
  RectAreaLightUniformsLib.init();
  const group = new THREE.Group();

  const wallMat = new THREE.MeshStandardMaterial({ color: 0x0a0607, roughness: 1, metalness: 0 });
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(44, 26), wallMat);
  wall.position.set(0, 2, -7);
  wall.layers.set(ROOM_LAYER);
  group.add(wall);

  const floorMat = new THREE.MeshStandardMaterial({
    color: 0x070405,
    roughness: 0.92,
    metalness: 0.05,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(44, 30), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, -3, -2);
  floor.layers.set(ROOM_LAYER);
  group.add(floor);

  const keyPanel = new THREE.RectAreaLight(0xfff0e4, 46, 3.2, 1.8);
  keyPanel.position.set(0.6, 6.2, 2.4);
  keyPanel.lookAt(0, -1.25, 0);
  group.add(keyPanel);

  const kickPanel = new THREE.RectAreaLight(0xff3a1e, 70, 2.4, 4.2);
  kickPanel.position.set(-5.6, 1.2, -3.8);
  kickPanel.lookAt(0, -1, -1);
  group.add(kickPanel);

  const fillPanel = new THREE.RectAreaLight(0x8fa8ff, 22, 2.6, 3.2);
  fillPanel.position.set(5.2, -0.4, 2.6);
  fillPanel.lookAt(0, -1.25, 0);
  group.add(fillPanel);

  // the key panel itself reads as a soft rectangle of light on the wall
  const panelMat = new THREE.MeshBasicMaterial({
    color: 0xfff0e4,
    transparent: true,
    opacity: 0.9,
  });
  const keyPanelMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.8), panelMat);
  keyPanelMesh.position.copy(keyPanel.position);
  keyPanelMesh.lookAt(0, -1.25, 0);
  keyPanelMesh.layers.set(ROOM_LAYER);
  for (const light of [keyPanel, kickPanel, fillPanel]) light.layers.enableAll();
  group.add(keyPanelMesh);

  scene.add(group);

  return {
    dispose() {
      wallMat.dispose();
      floorMat.dispose();
      panelMat.dispose();
      wall.geometry.dispose();
      floor.geometry.dispose();
      keyPanelMesh.geometry.dispose();
      scene.remove(group);
    },
  };
}

export function Hero3DScene({
  className,
  visibleRef,
}: {
  className?: string;
  /** The loop only runs while this element is on screen: past it, opaque content covers the canvas. */
  visibleRef?: RefObject<HTMLElement | null>;
}) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // Phones: fewer pixels (see adapt() in the loop) and no MSAA (the bloom pass already softens
    // the edges).
    const mobile = window.innerWidth < 768 || window.matchMedia("(pointer: coarse)").matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: !mobile, alpha: true });
    } catch {
      return;
    }
    let pixelRatio = Math.min(window.devicePixelRatio, mobile ? 1 : 1.75);
    renderer.setPixelRatio(pixelRatio);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.setClearColor(0x000000, 0);
    container.appendChild(renderer.domElement);
    renderer.domElement.style.position = "absolute";
    renderer.domElement.style.inset = "0";
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x050405, 0.05);
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
    camera.position.set(0, 0.2, 10);

    // canvas-generated studio environment, for reflections in the metal logo
    const envCanvas = document.createElement("canvas");
    envCanvas.width = 1024;
    envCanvas.height = 512;
    const eg = envCanvas.getContext("2d")!;
    eg.fillStyle = "#060506";
    eg.fillRect(0, 0, 1024, 512);
    const paint = (x: number, y: number, r: number, c0: string) => {
      const g = eg.createRadialGradient(x, y, 10, x, y, r);
      g.addColorStop(0, c0);
      g.addColorStop(1, "rgba(0,0,0,0)");
      eg.fillStyle = g;
      eg.fillRect(0, 0, 1024, 512);
    };
    paint(512, 60, 240, "#ffd8cc");
    paint(200, 300, 200, "#ff5a3c");
    paint(830, 320, 190, "#8a1a12");
    const envTex = new THREE.Texture(envCanvas);
    envTex.mapping = THREE.EquirectangularReflectionMapping;
    envTex.colorSpace = THREE.SRGBColorSpace;
    envTex.needsUpdate = true;
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    const envRT = pmrem.fromEquirectangular(envTex);
    scene.environment = envRT.texture;
    envTex.dispose();
    pmrem.dispose();

    const logoGroup = new THREE.Group();
    scene.add(logoGroup);
    const logoDisposables: Array<{ dispose: () => void }> = [];
    const texLoader = new THREE.TextureLoader();
    texLoader.load(LOGO_TEXTURE_URL, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
      const SIZE = 3.05;
      // 32 layers over the same total depth as the original 64 × 0.0055. Fewer than this and the
      // edge shows moiré bands mid-rotation (16–24 were tried).
      const LAYERS = 32;
      const STEP = (63 * 0.0055) / (LAYERS - 1);
      const geo = new THREE.PlaneGeometry(SIZE, SIZE);
      const frontMat = new THREE.MeshPhysicalMaterial({
        map: tex,
        transparent: true,
        alphaTest: 0.5,
        metalness: 0.85,
        roughness: 0.16,
        clearcoat: 1,
        clearcoatRoughness: 0.05,
        envMapIntensity: 1.9,
      });
      // The back layers only show as the edge: one shared, opaque material (alphaTest does the
      // cut-out), so they skip blending and are drawn front to back.
      const backMat = new THREE.MeshStandardMaterial({
        map: tex,
        alphaTest: 0.5,
        color: new THREE.Color(0.26, 0.038, 0.03),
        metalness: 0.94,
        roughness: 0.34,
        envMapIntensity: 1.25,
      });
      logoDisposables.push(geo, frontMat, backMat);
      for (let i = 0; i < LAYERS; i++) {
        const mesh = new THREE.Mesh(geo, i === LAYERS - 1 ? frontMat : backMat);
        mesh.position.z = (i - (LAYERS - 1)) * STEP;
        logoGroup.add(mesh);
      }
    });

    const DUST_N = 420;
    const dustPos = new Float32Array(DUST_N * 3);
    const dustSpeed = new Float32Array(DUST_N);
    for (let i = 0; i < DUST_N; i++) {
      const r = Math.pow(Math.random(), 0.6) * 2.9;
      const a = Math.random() * Math.PI * 2;
      dustPos[i * 3] = Math.cos(a) * r;
      dustPos[i * 3 + 1] = -2.6 + Math.random() * 7.4;
      dustPos[i * 3 + 2] = Math.sin(a) * r - 1.2;
      dustSpeed[i] = 0.0014 + Math.random() * 0.0036;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
    const dust = new THREE.Points(
      dustGeo,
      new THREE.PointsMaterial({
        color: 0xffb49a,
        size: 0.03,
        transparent: true,
        opacity: 0.8,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        sizeAttenuation: true,
      }),
    );
    scene.add(dust);

    const key = new THREE.SpotLight(0xfff0e4, 16, 30, Math.PI / 9, 0.42, 1.6);
    key.position.set(0.5, 7.6, 4.2);
    scene.add(key, key.target);
    const kick = new THREE.SpotLight(0xff3a1e, 22, 24, Math.PI / 7, 0.6, 1.7);
    kick.position.set(-5.2, 1.4, -3.4);
    scene.add(kick, kick.target);
    const fill = new THREE.SpotLight(0xbdd2ff, 5, 24, Math.PI / 6, 0.7, 1.6);
    fill.position.set(4.6, -0.8, 3.0);
    scene.add(fill, fill.target);
    const back = new THREE.PointLight(0xff7a4a, 6, 10, 2);
    back.position.set(0, 0.6, -2.2);
    scene.add(back);
    const hemi = new THREE.HemisphereLight(0x241c1d, 0x060405, 0.34);
    scene.add(hemi);
    for (const light of [key, kick, fill, back, hemi]) light.layers.enableAll();

    const room = createRoom(scene);

    const composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    const bloom = new BloomEffect({
      blendFunction: BlendFunction.ADD,
      mipmapBlur: true,
      luminanceThreshold: 0.78,
      luminanceSmoothing: 0.25,
      intensity: 0.55,
      radius: 0.5,
    });
    // Half-resolution bloom. With mipmapBlur, resolutionScale is ignored and the blur chain
    // already starts at half size: only the luminance threshold pass ran at full size.
    bloom.luminancePass.resolution.scale = 0.5;
    composer.addPass(new EffectPass(camera, bloom));

    // Same format as the composer's own buffer (8-bit sRGB), so the room comes out unchanged.
    const roomRT = composer.inputBuffer.clone();
    function drawRoom() {
      const size = renderer.getDrawingBufferSize(new THREE.Vector2());
      roomRT.setSize(size.x, size.y);
      scene.background = null;
      camera.layers.set(ROOM_LAYER);
      renderer.setRenderTarget(roomRT);
      renderer.clear();
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      camera.layers.set(0);
      scene.background = roomRT.texture;
    }

    let lastWidth = -1;

    function resize(force = false) {
      if (!container) return;
      const { width, height } = container.getBoundingClientRect();
      renderer.setSize(width, height);
      composer.setSize(width, height);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      // Mobile browsers fire resize when the address bar hides/shows on scroll —
      // that only changes height, so skip re-laying-out the logo (and redrawing the
      // room) unless the width changed. Otherwise it visibly "jumps".
      if (width === lastWidth && !force) return;
      lastWidth = width;
      const small = width < 1080;
      logoGroup.scale.setScalar(small ? 0.6 : 0.86);
      logoGroup.position.y = small ? 0.1 : -1.25;
      camera.position.z = small ? 12.5 : 10.6;
      key.target.position.copy(logoGroup.position);
      kick.target.position.copy(logoGroup.position);
      fill.target.position.copy(logoGroup.position);
      drawRoom();
    }
    resize();
    const resizeObserver = new ResizeObserver(() => resize());
    resizeObserver.observe(container);

    const clock = new THREE.Clock();
    let rafId = 0;
    // Time only advances while the loop runs, so the logo resumes from the angle it stopped at.
    let t = 0;

    // Phones: if the first 2 s average over 22 ms a frame (under ~45 fps), step the resolution
    // down by 0.15 per further second while that holds, to 0.75 at the least. It never goes back
    // up mid-session, so the logo can't flicker between sizes.
    const MIN_RATIO = 0.75;
    let adapting = mobile && pixelRatio > MIN_RATIO;
    let windowStart = -1;
    let windowFrames = 0;
    let windowMs = 2000;
    function adapt(now: number) {
      if (windowStart < 0) {
        windowStart = now;
        windowFrames = 0;
        return;
      }
      windowFrames++;
      const elapsed = now - windowStart;
      if (elapsed < windowMs) return;
      windowStart = -1;
      windowMs = 1000;
      if (elapsed / windowFrames <= 22) {
        adapting = false;
        return;
      }
      pixelRatio = Math.max(MIN_RATIO, Math.round((pixelRatio - 0.15) * 100) / 100);
      adapting = pixelRatio > MIN_RATIO;
      // Resized and redrawn within this frame, before it's shown: no blank frame.
      renderer.setPixelRatio(pixelRatio);
      resize(true);
    }

    function frame(now: number) {
      rafId = requestAnimationFrame(frame);
      t += clock.getDelta();
      if (adapting) adapt(now);

      logoGroup.rotation.y = reduced ? 0 : Math.sin(t * 0.24) * 0.62;

      if (!reduced) {
        const arr = dustGeo.attributes.position.array as Float32Array;
        for (let i = 0; i < DUST_N; i++) {
          arr[i * 3 + 1] += dustSpeed[i];
          if (arr[i * 3 + 1] > 5.2) arr[i * 3 + 1] = -2.6;
        }
        dustGeo.attributes.position.needsUpdate = true;
      }

      composer.render();
    }

    // Nothing to draw while the hero is scrolled away or the tab is hidden.
    let onScreen = true;
    function sync() {
      const run = onScreen && !document.hidden;
      if (run && !rafId) {
        clock.getDelta();
        windowStart = -1;
        rafId = requestAnimationFrame(frame);
      } else if (!run && rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    }
    let io: IntersectionObserver | undefined;

    if (reduced) {
      composer.render();
    } else {
      sync();
      const visibleEl = visibleRef?.current;
      if (visibleEl) {
        io = new IntersectionObserver(([entry]) => {
          onScreen = entry.isIntersecting;
          sync();
        });
        io.observe(visibleEl);
      }
      document.addEventListener("visibilitychange", sync);
    }

    return () => {
      cancelAnimationFrame(rafId);
      io?.disconnect();
      document.removeEventListener("visibilitychange", sync);
      resizeObserver.disconnect();
      composer.dispose();
      roomRT.dispose();
      room.dispose();
      logoDisposables.forEach((d) => d.dispose());
      dustGeo.dispose();
      envRT.dispose();
      renderer.dispose();
      container?.removeChild(renderer.domElement);
    };
  }, [visibleRef]);

  return <div ref={containerRef} className={className} aria-hidden="true" />;
}
