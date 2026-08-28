import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import * as THREE from "three";
import {
  BASE_SCALE,
  buildCardMesh,
  createCardCamera,
  createCardLights,
  type CardMeshHandle,
} from "./cardMesh";
import {
  HOLD_A,
  HOLD_B,
  SCROLL_DAMPING,
  centerAmount,
  decomposeScroll,
  easeInOut,
  pauseProgress,
  scrollToTarget,
  wrapperHeightPx,
} from "./vaultMotion";
import type { VaultCard } from "./vaultCards";

THREE.Cache.enabled = true;

const REVEAL_THRESHOLDS = [0.05, 0.22, 0.38, 0.54, 0.7];
const CLICK_MAX_DRIFT = 7;

type Pose = { x: number; y: number; z: number; scale: number };

const ACTIVE_POSE: Pose = { x: 0, y: -0.05, z: 0.6, scale: BASE_SCALE * 1.55 };
const ORIGIN_POSE: Pose = { x: 0, y: -0.1, z: -2.2, scale: BASE_SCALE * 0.15 };

function rowSlotPose(index: number): Pose {
  const dist = Math.abs(index - 2.5);
  return {
    x: (index - 2.5) * 1.55,
    y: -0.1,
    z: -1.9 - dist * 0.18,
    scale: BASE_SCALE * (0.66 - dist * 0.045),
  };
}

function lerpPose(a: Pose, b: Pose, t: number): Pose {
  return {
    x: THREE.MathUtils.lerp(a.x, b.x, t),
    y: THREE.MathUtils.lerp(a.y, b.y, t),
    z: THREE.MathUtils.lerp(a.z, b.z, t),
    scale: THREE.MathUtils.lerp(a.scale, b.scale, t),
  };
}

export type VaultSceneState = {
  phase: "showcase" | "chapter";
  activeIndex: number;
  revealStep: number;
  isOpen: boolean;
  showArrows: boolean;
  activeCard: VaultCard | null;
};

export type VaultSceneHandle = {
  closeDetails: () => void;
};

type VaultSceneProps = {
  cards: VaultCard[];
  wrapperRef: React.RefObject<HTMLDivElement | null>;
  onStateChange: (state: VaultSceneState) => void;
};

type CardRuntime = {
  handle: CardMeshHandle;
  index: number;
  spin: number;
  opened: boolean;
  liftT: number;
  wasCentered: boolean;
};

const VaultScene = forwardRef<VaultSceneHandle, VaultSceneProps>(function VaultScene(
  { cards, wrapperRef, onStateChange },
  ref,
) {
  const hostRef = useRef<HTMLDivElement>(null);
  const closeRequestRef = useRef<() => void>(() => {});

  useImperativeHandle(ref, () => ({
    closeDetails: () => closeRequestRef.current(),
  }));

  useEffect(() => {
    const host = hostRef.current;
    const wrapper = wrapperRef.current;
    if (!host || !wrapper) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const scene = new THREE.Scene();
    const camera = createCardCamera(1);
    const renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      powerPreference: "high-performance",
      premultipliedAlpha: true,
    });
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.domElement.className = "vault-scene-canvas";
    renderer.domElement.setAttribute("role", "img");
    renderer.domElement.setAttribute(
      "aria-label",
      "Vitrine 3D interativa da Benfica Vault com seis cartas colecionáveis.",
    );
    host.appendChild(renderer.domElement);

    const { key: keyLight } = createCardLights(scene);

    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin("anonymous");
    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();

    const runtimes: CardRuntime[] = cards.map((card, index) => {
      const handle = buildCardMesh({
        loader,
        maxAnisotropy,
        frontSrc: card.frontImage,
        backSrc: card.backImage,
      });
      handle.group.position.set(ORIGIN_POSE.x, ORIGIN_POSE.y, ORIGIN_POSE.z);
      handle.group.scale.setScalar(ORIGIN_POSE.scale);
      scene.add(handle.group);
      return { handle, index, spin: 0, opened: false, liftT: 0, wasCentered: false };
    });

    let width = 1;
    let height = 1;
    const resize = () => {
      const bounds = host.getBoundingClientRect();
      width = Math.max(1, bounds.width);
      height = Math.max(1, bounds.height);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      camera.position.z = width < 620 ? 9.6 : 8.2;
    };
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(host);
    resize();

    // --- ponteiro: hover para a key light, arrasto com inércia na peça ativa, clique abre a ficha ---
    let hoverX = 0;
    let hoverY = 0;
    let dragging = false;
    let dragStartX = 0;
    let dragStartY = 0;
    let dragMoved = 0;
    let lastPointerX = 0;
    let dragVelocityY = 0;
    let manualRotation = 0;

    let activeIndex = -1; // -1 durante a montra
    let openIndex = -1;
    let openedAtTarget = 0;
    let lockingRotation = false;
    let lockTargetRotation = 0;

    const raycaster = new THREE.Raycaster();

    const activeRuntime = () => (activeIndex >= 0 ? runtimes[activeIndex] : null);

    const requestClose = () => {
      const runtime = activeRuntime();
      if (runtime && runtime.opened) {
        runtime.opened = false;
        runtime.spin = runtime.handle.group.rotation.y;
      }
      openIndex = -1;
    };
    closeRequestRef.current = requestClose;

    const onPointerDown = (event: PointerEvent) => {
      dragging = true;
      dragStartX = event.clientX;
      dragStartY = event.clientY;
      lastPointerX = event.clientX;
      dragMoved = 0;
      dragVelocityY = 0;
      renderer.domElement.setPointerCapture(event.pointerId);
    };

    const onPointerMove = (event: PointerEvent) => {
      const bounds = renderer.domElement.getBoundingClientRect();
      hoverX = ((event.clientX - bounds.left) / Math.max(bounds.width, 1) - 0.5) * 2;
      hoverY = ((event.clientY - bounds.top) / Math.max(bounds.height, 1) - 0.5) * 2;

      if (!dragging) return;
      dragMoved = Math.max(
        dragMoved,
        Math.hypot(event.clientX - dragStartX, event.clientY - dragStartY),
      );
      const runtime = activeRuntime();
      if (!runtime || runtime.opened) return;
      const deltaX = event.clientX - lastPointerX;
      manualRotation += deltaX * 0.011;
      dragVelocityY = deltaX * 0.0018;
      lastPointerX = event.clientX;
    };

    const onPointerUp = (event: PointerEvent) => {
      if (renderer.domElement.hasPointerCapture(event.pointerId)) {
        renderer.domElement.releasePointerCapture(event.pointerId);
      }
      dragging = false;
      if (dragMoved >= CLICK_MAX_DRIFT) return;

      const runtime = activeRuntime();
      if (!runtime || runtime.opened) return;

      const bounds = renderer.domElement.getBoundingClientRect();
      const ndcX = ((event.clientX - bounds.left) / Math.max(bounds.width, 1)) * 2 - 1;
      const ndcY = -(((event.clientY - bounds.top) / Math.max(bounds.height, 1)) * 2 - 1);
      raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), camera);
      const hits = raycaster.intersectObjects(
        [runtime.handle.body, runtime.handle.front, runtime.handle.back],
        false,
      );
      if (hits.length === 0) return;

      const current = runtime.handle.group.rotation.y;
      lockTargetRotation = Math.round(current / (Math.PI * 2)) * Math.PI * 2;
      lockingRotation = true;
      runtime.opened = true;
      openIndex = runtime.index;
      openedAtTarget = lastTarget;
    };

    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    renderer.domElement.addEventListener("pointermove", onPointerMove);
    renderer.domElement.addEventListener("pointerup", onPointerUp);
    renderer.domElement.addEventListener("pointercancel", onPointerUp);

    // --- ciclo de scroll ---
    let actual = 0;
    let lastTarget = 0;
    let animationFrame = 0;

    const reported: Partial<VaultSceneState> = {};
    const reportIfChanged = (next: VaultSceneState) => {
      if (
        reported.phase === next.phase &&
        reported.activeIndex === next.activeIndex &&
        reported.revealStep === next.revealStep &&
        reported.isOpen === next.isOpen &&
        reported.showArrows === next.showArrows &&
        reported.activeCard === next.activeCard
      ) {
        return;
      }
      Object.assign(reported, next);
      onStateChange(next);
    };

    let lastAriaIndex = -2;

    const animate = () => {
      const bounds = wrapper.getBoundingClientRect();
      const viewportHeight = window.innerHeight;
      const totalHeight = wrapperHeightPx(viewportHeight);
      const localScrolled = THREE.MathUtils.clamp(-bounds.top, 0, totalHeight - viewportHeight);
      const target = scrollToTarget(localScrolled, viewportHeight);
      lastTarget = target;
      actual = THREE.MathUtils.lerp(actual, target, SCROLL_DAMPING);

      const { phase, chapterIndex, u } = decomposeScroll(actual);
      activeIndex = phase === "chapter" ? chapterIndex : -1;

      if (!dragging) {
        manualRotation += dragVelocityY;
        dragVelocityY *= 0.93;
      }

      keyLight.position.x = 4.8 + hoverX * 1.4;
      keyLight.position.y = 6.2 - hoverY * 1.1;

      for (const runtime of runtimes) {
        const isActive = phase === "chapter" && runtime.index === activeIndex;
        const centerT = isActive ? centerAmount(u) : 0;
        const showcaseT = phase === "showcase" ? easeInOut(actual) : 1;

        const pose =
          phase === "showcase"
            ? lerpPose(ORIGIN_POSE, rowSlotPose(runtime.index), showcaseT)
            : lerpPose(rowSlotPose(runtime.index), ACTIVE_POSE, centerT);

        // levanta e encolhe ligeiramente a peça ativa quando a ficha está aberta,
        // para nunca ficar tapada pelo painel
        runtime.liftT = THREE.MathUtils.lerp(runtime.liftT, runtime.opened ? 1 : 0, 0.12);

        runtime.handle.group.position.set(pose.x, pose.y + runtime.liftT * 0.9, pose.z);
        runtime.handle.group.scale.setScalar(pose.scale * (1 - runtime.liftT * 0.1));

        const opacity =
          phase === "showcase" ? 0.55 + showcaseT * 0.1 : THREE.MathUtils.lerp(0.5, 1, centerT);
        (runtime.handle.body.material as THREE.MeshPhysicalMaterial).opacity = opacity;
        (runtime.handle.front.material as THREE.MeshPhysicalMaterial).opacity = opacity;
        (runtime.handle.back.material as THREE.MeshPhysicalMaterial).opacity = opacity;

        // --- rotação: cada carta guarda o seu próprio ângulo, nunca partilhado ---
        const inPause = isActive && u >= HOLD_A && u < HOLD_B;

        if (runtime.opened) {
          if (lockingRotation && runtime.index === openIndex) {
            runtime.handle.group.rotation.y = THREE.MathUtils.lerp(
              runtime.handle.group.rotation.y,
              lockTargetRotation,
              0.18,
            );
            if (Math.abs(runtime.handle.group.rotation.y - lockTargetRotation) < 0.001) {
              runtime.handle.group.rotation.y = lockTargetRotation;
              lockingRotation = false;
            }
          }
          // travada: não se mexe mais enquanto a ficha está aberta
        } else if (isActive) {
          if (!runtime.wasCentered) {
            // nova peça ativa: entra sempre de frente
            runtime.spin = 0;
          }
          if (inPause) {
            if (!reducedMotion) runtime.spin += 0.0042;
            runtime.spin += manualRotation;
            manualRotation = 0;
            runtime.handle.group.rotation.y = runtime.spin;
          } else if (dragging && runtime.index === activeIndex) {
            runtime.spin += manualRotation;
            manualRotation = 0;
            runtime.handle.group.rotation.y = runtime.spin;
          }
          // fora da pausa (a chegar/a sair): ângulo congelado, sem interpolação
        } else if (runtime.wasCentered) {
          // acabou de sair de cena por completo: repõe a zero
          runtime.spin = 0;
          runtime.handle.group.rotation.y = 0;
        }

        runtime.wasCentered = isActive;

        // fecha sozinho se o utilizador continuar o scroll para longe do ponto onde abriu
        if (runtime.opened && Math.abs(target - openedAtTarget) > 0.01) {
          runtime.opened = false;
          runtime.spin = runtime.handle.group.rotation.y;
          openIndex = -1;
        }
      }

      if (activeIndex !== lastAriaIndex) {
        lastAriaIndex = activeIndex;
        const label =
          activeIndex >= 0
            ? `Vitrine 3D interativa: a mostrar ${cards[activeIndex].title}.`
            : "Vitrine 3D interativa da Benfica Vault com seis cartas colecionáveis.";
        renderer.domElement.setAttribute("aria-label", label);
      }

      const activeRuntimeNow = activeIndex >= 0 ? runtimes[activeIndex] : null;
      const { u: activeU } = decomposeScroll(actual);
      const inPauseWindow = phase === "chapter" && activeU >= HOLD_A && activeU < HOLD_B;
      const revealStep = inPauseWindow
        ? REVEAL_THRESHOLDS.filter((t) => pauseProgress(activeU) >= t).length
        : 0;

      reportIfChanged({
        phase,
        activeIndex,
        revealStep,
        isOpen: activeRuntimeNow?.opened ?? false,
        showArrows: phase === "chapter",
        activeCard: activeIndex >= 0 ? cards[activeIndex] : null,
      });

      renderer.render(scene, camera);
      animationFrame = window.requestAnimationFrame(animate);
    };

    animate();

    return () => {
      window.cancelAnimationFrame(animationFrame);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      renderer.domElement.removeEventListener("pointermove", onPointerMove);
      renderer.domElement.removeEventListener("pointerup", onPointerUp);
      renderer.domElement.removeEventListener("pointercancel", onPointerUp);
      for (const runtime of runtimes) runtime.handle.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cards]);

  return <div ref={hostRef} className="absolute inset-0" />;
});

export default VaultScene;
