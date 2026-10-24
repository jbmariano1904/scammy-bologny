import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import * as THREE from "three";
import {
  BASE_SCALE,
  buildCardMesh,
  createCardCamera,
  createCardLights,
  textureLimits,
  type CardMeshHandle,
} from "./cardMesh";
import {
  HOLD_A,
  HOLD_B,
  PHONE_QUERY,
  decomposeScroll,
  easeInOut,
  plateauCurve,
  pauseProgress,
  scrollToTarget,
  wrapperHeightPx,
  type VaultPace,
} from "./vaultMotion";
import type { VaultCard } from "./vaultCards";

THREE.Cache.enabled = true;

const REVEAL_THRESHOLDS = [0.05, 0.22, 0.38, 0.54, 0.7];
const CLICK_MAX_DRIFT = 7;
/** No toque, o arrasto só roda a carta depois de se revelar horizontal por esta margem (px). */
const TOUCH_AXIS_LOCK = 8;
const LIFT_AMOUNT = 0.9;
const OPEN_SHRINK = 0.1;
/**
 * No telemóvel a ficha ocupa até 70% do ecrã: a peça sobe e encolhe o bastante para caber
 * inteira entre a navbar e o topo da folha.
 */
const PHONE_LIFT_AMOUNT = 1.6;
const PHONE_OPEN_SHRINK = 0.55;

/**
 * Montra no telemóvel. No PC a fila entra pela direita e as primeiras peças já se veem na
 * borda; num ecrã estreito ficava toda fora. Aqui as peças abrem-se num leque centrado (a do
 * meio à frente), à escala que couber na largura, e desfazem-se suavemente até à pose normal
 * no início da pausa da primeira peça (SHOWCASE_END): a partir daí é a mesma cena de sempre.
 */
const SHOWCASE_END = 1 + HOLD_A;

/**
 * Luz do vault (Pedido 10): a face de frente fica com a luminância e a saturação do scan.
 * Fill branca (a azulada acinzentava as cartas quentes); key baixa e verniz/base com lóbulos
 * apertados, para o reflexo passar a ~±0,3 rad de rotação em vez de ficar como véu na face.
 */
const VAULT_LIGHTS = { hemi: 1.2, key: 2.3, fill: 0.75, fillColor: 0xffffff };
const VAULT_KEY_Y = 1;
const VAULT_FRONT_FINISH = { roughness: 0.12, clearcoatRoughness: 0.1 };

/** Parte de cada peça tapada que fica sempre à vista. */
const FAN_MIN_VISIBLE = 0.35;
const FAN_MAX_SCALE = 0.75;
/** Fração da largura visível que o leque pode ocupar (folga para a inclinação das pontas). */
const FAN_WIDTH_USE = 0.84;
/** Fração da altura visível que uma peça pode ocupar (fica livre da navbar e dos traços). */
const FAN_HEIGHT_USE = 0.5;
/** Inclinação das peças das pontas (rad) e quanto recuam em profundidade. */
const FAN_TILT = 0.12;
const FAN_DEPTH = 0.3;

type FanPose = { x: number; y: number; z: number; scale: number; rotZ: number };

/**
 * Fórmulas exatas do protótipo. `m` é a plateauCurve da peça i em relação à sua
 * própria posição no capítulo (d = actual - (1+i)): -1 a chegar, 0 em pausa, 1 a
 * sair. `am = |m|`, `sd = sinal(m)`. `extra` espalha peças mais distantes do seu
 * próprio capítulo (ainda por vir, ou já passadas) pela fila — cresce com a
 * distância ao momento em que a peça é/foi protagonista, saturando aos 3.2.
 * Em am=1 a opacidade fica em 0.45, não em 0 — a fila tem de ficar sempre visível
 * ao fundo, nunca cortada por opacidade zero.
 */
function cardTransform(d: number, isActive: boolean, lift: number, shrink: number, bob: number) {
  const m = plateauCurve(d);
  const am = Math.abs(m);
  const sd = Math.sign(m);
  const extra = THREE.MathUtils.clamp(Math.abs(d) - 0.5, 0, 3.2);

  const x = -sd * (am * 2.85 + extra * 1.5);
  const z = -(am * 2.6 + extra * 1.2);
  const y = bob - am * 0.26 - extra * 0.05 + (isActive ? lift : 0);
  const scaleBase = THREE.MathUtils.clamp(1 - am * 0.42 - extra * 0.05, 0.34, 1);
  const scale = scaleBase * (isActive ? 1 - shrink : 1);
  const opacity = THREE.MathUtils.clamp(1 - am * 0.55 - extra * 0.14, 0, 1);

  return { m, x, y, z, scale, opacity };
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
  introVh: number;
  pace: VaultPace;
  /** Altura fixa do palco no telemóvel; `null` no PC, onde se usa o innerHeight. */
  stageH: number | null;
  onStateChange: (state: VaultSceneState) => void;
};

type CardRuntime = {
  handle: CardMeshHandle;
  index: number;
  opened: boolean;
  liftT: number;
  wasCentered: boolean;
};

function getSpin(runtime: CardRuntime): number {
  return (runtime.handle.group.userData.spin as number | undefined) ?? 0;
}

function setSpin(runtime: CardRuntime, value: number): void {
  runtime.handle.group.userData.spin = value;
}

const VaultScene = forwardRef<VaultSceneHandle, VaultSceneProps>(function VaultScene(
  { cards, wrapperRef, introVh, pace, stageH, onStateChange },
  ref,
) {
  const hostRef = useRef<HTMLDivElement>(null);
  // lido a cada frame: o ritmo muda (rodar o telemóvel) sem reconstruir a cena
  const paceRef = useRef(pace);
  paceRef.current = pace;
  const stageHRef = useRef(stageH);
  stageHRef.current = stageH;
  const closeRequestRef = useRef<() => void>(() => {});
  const pieceCount = cards.length;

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
    // Telemóvel: menos píxeis (ver adapt() no ciclo) e sem MSAA, que no bordo da carta não se
    // nota. Começa em 1,5 e não em 1,0: a 1,0 num ecrã 3× o texto da carta fica mole, a 1,5 fica
    // quase igual ao 2 de antes. Decidido ao criar o contexto, que é quando o antialias se
    // escolhe; no PC fica como sempre esteve.
    const phone = window.matchMedia(PHONE_QUERY).matches;
    const renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: !phone,
      powerPreference: "high-performance",
      premultipliedAlpha: true,
    });
    renderer.setClearColor(0x000000, 0);
    let pixelRatio = Math.min(window.devicePixelRatio, phone ? 1.5 : 2);
    renderer.setPixelRatio(pixelRatio);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    // Linear e não ACES: o ACES lava e dessatura a face (Pedido 10). Com as luzes de VAULT_LIGHTS
    // a face sai com a cor e o contraste do scan; só os reflexos de passagem saturam.
    renderer.toneMapping = THREE.LinearToneMapping;
    renderer.toneMappingExposure = 1;
    renderer.domElement.className = "vault-scene-canvas";
    // O scroll vertical fica para a página; o arrasto horizontal fica para rodar a carta. Sem
    // isto, o browser tomava conta de qualquer arrasto no ecrã de toque e cortava a rotação com
    // um pointercancel ao fim de um ou dois eventos.
    renderer.domElement.style.touchAction = "pan-y";
    renderer.domElement.setAttribute("role", "img");
    renderer.domElement.setAttribute(
      "aria-label",
      `Vitrine 3D interativa de The Vault com ${pieceCount} ${pieceCount === 1 ? "peça" : "peças"} colecionáveis.`,
    );
    host.appendChild(renderer.domElement);

    const { key: keyLight } = createCardLights(scene, VAULT_LIGHTS);

    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin("anonymous");
    const limits = textureLimits(renderer);

    const runtimes: CardRuntime[] = cards.map((card, index) => {
      const handle = buildCardMesh({
        loader,
        limits,
        frontSrc: card.frontImage,
        backSrc: card.backImage,
        landscape: card.landscape,
        format: card.format,
        frontFinish: VAULT_FRONT_FINISH,
      });
      handle.group.userData.spin = 0;
      scene.add(handle.group);
      return { handle, index, opened: false, liftT: 0, wasCentered: false };
    });

    let width = 1;
    let height = 1;
    const resize = () => {
      const bounds = host.getBoundingClientRect();
      width = Math.max(1, bounds.width);
      height = Math.max(1, bounds.height);
      renderer.setSize(width, height);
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
    // toque à espera de mostrar a direção: ainda não roda nem captura o ponteiro
    let touchPending = false;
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
        setSpin(runtime, runtime.handle.group.rotation.y);
      }
      openIndex = -1;
    };
    closeRequestRef.current = requestClose;

    const onPointerDown = (event: PointerEvent) => {
      dragStartX = event.clientX;
      dragStartY = event.clientY;
      lastPointerX = event.clientX;
      dragMoved = 0;
      if (event.pointerType === "touch") {
        // um gesto vertical nunca pode rodar a carta nem prender o scroll: só depois de ser
        // claramente horizontal é que vira arrasto (ver onPointerMove)
        touchPending = true;
        return;
      }
      dragging = true;
      dragVelocityY = 0;
      renderer.domElement.setPointerCapture(event.pointerId);
    };

    const onPointerMove = (event: PointerEvent) => {
      const bounds = renderer.domElement.getBoundingClientRect();
      hoverX = ((event.clientX - bounds.left) / Math.max(bounds.width, 1) - 0.5) * 2;
      hoverY = ((event.clientY - bounds.top) / Math.max(bounds.height, 1) - 0.5) * 2;

      if (!dragging && !touchPending) return;
      dragMoved = Math.max(
        dragMoved,
        Math.hypot(event.clientX - dragStartX, event.clientY - dragStartY),
      );
      if (touchPending) {
        const dx = Math.abs(event.clientX - dragStartX);
        const dy = Math.abs(event.clientY - dragStartY);
        if (dy > dx + TOUCH_AXIS_LOCK) touchPending = false;
        if (dx <= dy + TOUCH_AXIS_LOCK) return;
        touchPending = false;
        dragging = true;
        dragVelocityY = 0;
        renderer.domElement.setPointerCapture(event.pointerId);
      }
      const runtime = activeRuntime();
      if (!runtime) return;
      // arrasto ativo mesmo com a ficha aberta — deixa a peça rodar para se ver
      // o verso/cantos enquanto se lê a ficha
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
      touchPending = false;
      if (dragMoved >= CLICK_MAX_DRIFT) return;

      const runtime = activeRuntime();
      if (!runtime) return;

      const bounds = renderer.domElement.getBoundingClientRect();
      const ndcX = ((event.clientX - bounds.left) / Math.max(bounds.width, 1)) * 2 - 1;
      const ndcY = -(((event.clientY - bounds.top) / Math.max(bounds.height, 1)) * 2 - 1);
      raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), camera);
      const hits = raycaster.intersectObjects(
        [runtime.handle.body, runtime.handle.front, runtime.handle.back],
        false,
      );
      if (hits.length === 0) return;

      if (runtime.opened) {
        // clicar na peça outra vez fecha a ficha
        requestClose();
        return;
      }

      const current = runtime.handle.group.rotation.y;
      lockTargetRotation = Math.round(current / (Math.PI * 2)) * Math.PI * 2;
      lockingRotation = true;
      runtime.opened = true;
      openIndex = runtime.index;
      openedAtTarget = lastTarget;
    };

    // Cancelado pelo browser (por exemplo, porque o gesto virou scroll): nunca conta como toque.
    const onPointerCancel = (event: PointerEvent) => {
      dragMoved = CLICK_MAX_DRIFT;
      onPointerUp(event);
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") requestClose();
    };

    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    renderer.domElement.addEventListener("pointermove", onPointerMove);
    renderer.domElement.addEventListener("pointerup", onPointerUp);
    renderer.domElement.addEventListener("pointercancel", onPointerCancel);
    window.addEventListener("keydown", onKeyDown);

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

    // Leque da montra no telemóvel, no plano z = 0, a partir da largura real de cada peça (a
    // malha muda de proporção quando a imagem carrega).
    const fanLayout = (): FanPose[] => {
      const n = runtimes.length;
      let maxW = 0;
      let maxH = 0;
      for (const runtime of runtimes) {
        const geometry = runtime.handle.body.geometry;
        if (!geometry.boundingBox) geometry.computeBoundingBox();
        const box = geometry.boundingBox;
        if (!box) continue;
        maxW = Math.max(maxW, (box.max.x - box.min.x) * BASE_SCALE);
        maxH = Math.max(maxH, (box.max.y - box.min.y) * BASE_SCALE);
      }
      if (!maxW || !maxH) return [];
      const halfH = camera.position.z * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      const availW = 2 * halfH * camera.aspect * FAN_WIDTH_USE;
      const scale = Math.min(
        FAN_MAX_SCALE,
        availW / (maxW * (1 + (n - 1) * FAN_MIN_VISIBLE)),
        (2 * halfH * FAN_HEIGHT_USE) / maxH,
      );
      const step = n > 1 ? Math.min(1.08 * maxW * scale, (availW - maxW * scale) / (n - 1)) : 0;
      return runtimes.map((runtime) => {
        const offset = runtime.index - (n - 1) / 2;
        const t = n > 1 ? offset / ((n - 1) / 2) : 0;
        return {
          x: offset * step,
          y: -t * t * 0.1 * maxH * scale,
          // a do meio à frente; em empate (n par), a peça anterior fica à frente da seguinte
          z: -Math.abs(t) * FAN_DEPTH - (offset > 0 ? 0.02 : 0),
          scale,
          rotZ: -t * FAN_TILT,
        };
      });
    };

    // Telemóvel, como no hero da homepage: se os primeiros 2 s passarem dos 22 ms por frame
    // (menos de ~45 fps), a resolução desce 0,15 por cada segundo seguinte em que isso se
    // mantenha, até 0,75. Nunca volta a subir a meio da sessão, para a carta não piscar.
    const MIN_RATIO = 0.75;
    let adapting = phone && pixelRatio > MIN_RATIO;
    let windowStart = -1;
    let windowFrames = 0;
    let windowMs = 2000;
    const adapt = (now: number) => {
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
      // setPixelRatio redimensiona o canvas já; o render deste frame sai na resolução nova.
      renderer.setPixelRatio(pixelRatio);
    };
    // Com o separador escondido não há frames: a janela de medida recomeça no regresso.
    const onVisibility = () => {
      windowStart = -1;
    };
    document.addEventListener("visibilitychange", onVisibility);

    const animate = () => {
      const bounds = wrapper.getBoundingClientRect();
      const viewportHeight = stageHRef.current ?? window.innerHeight;
      const { segVh, damping } = paceRef.current;
      const totalHeight = wrapperHeightPx(viewportHeight, pieceCount, introVh, segVh);
      const localScrolled = THREE.MathUtils.clamp(-bounds.top, 0, totalHeight - viewportHeight);
      const target = scrollToTarget(localScrolled, viewportHeight, pieceCount, introVh, segVh);
      lastTarget = target;
      actual = THREE.MathUtils.lerp(actual, target, damping);

      const { phase, chapterIndex, u } = decomposeScroll(actual, pieceCount);
      activeIndex = phase === "chapter" ? chapterIndex : -1;

      if (!dragging) {
        manualRotation += dragVelocityY;
        dragVelocityY *= 0.93;
      }

      keyLight.position.x = 4.8 + hoverX * 1.4;
      keyLight.position.y = VAULT_KEY_Y - hoverY * 1.1;

      const elapsed = performance.now() / 1000;

      // telemóvel, no topo da montra: 0 = leque, 1 = pose normal (início da pausa da peça 1)
      const phoneNow = stageHRef.current !== null;
      const showcaseK = phoneNow && actual < SHOWCASE_END ? easeInOut(actual / SHOWCASE_END) : 1;
      const fan = showcaseK < 1 ? fanLayout() : [];
      // A qualidade decide-se nas peças, onde se passa o tempo, e não no leque da montra (mais
      // peças à vista, e passageiro): como o pixel ratio nunca volta a subir, medir aqui deixava
      // a peça mais mole a sessão inteira. Na montra a janela de medida fica parada.
      if (adapting) {
        if (showcaseK < 1) windowStart = -1;
        else adapt(performance.now());
      }

      for (const runtime of runtimes) {
        const i = runtime.index;
        const isActive = i === activeIndex;
        const d = actual - (1 + i);

        // levanta e encolhe ligeiramente a peça ativa quando a ficha está aberta,
        // para nunca ficar tapada pelo painel
        runtime.liftT = THREE.MathUtils.lerp(runtime.liftT, runtime.opened ? 1 : 0, 0.12);
        const phone = stageHRef.current !== null;
        const lift = runtime.liftT * (phone ? PHONE_LIFT_AMOUNT : LIFT_AMOUNT);
        const shrink = runtime.liftT * (phone ? PHONE_OPEN_SHRINK : OPEN_SHRINK);
        // flutuação em repouso, com fase ligeiramente diferente por peça
        const bob = Math.sin(elapsed * 0.72 + i * 0.4) * 0.055;

        const { m, x, y, z, scale, opacity } = cardTransform(d, isActive, lift, shrink, bob);

        const fanPose = fan[i];
        // pose em que a peça vai estar no fim da montra; aí coincide com a normal
        const end = fanPose
          ? cardTransform(SHOWCASE_END - (1 + i), isActive, lift, shrink, bob)
          : null;
        if (fanPose && end) {
          const lerp = THREE.MathUtils.lerp;
          runtime.handle.group.position.set(
            lerp(fanPose.x, end.x, showcaseK),
            lerp(fanPose.y + bob, end.y, showcaseK),
            lerp(fanPose.z, end.z, showcaseK),
          );
          runtime.handle.group.scale.setScalar(
            lerp(fanPose.scale, end.scale, showcaseK) * BASE_SCALE,
          );
          runtime.handle.group.rotation.z = fanPose.rotZ * (1 - showcaseK);
        } else {
          runtime.handle.group.position.set(x, y, z);
          runtime.handle.group.scale.setScalar(scale * BASE_SCALE);
          if (phoneNow) runtime.handle.group.rotation.z = 0;
        }
        const shownOpacity = end ? THREE.MathUtils.lerp(1, end.opacity, showcaseK) : opacity;

        (runtime.handle.body.material as THREE.MeshPhysicalMaterial).opacity = shownOpacity;
        (runtime.handle.front.material as THREE.MeshPhysicalMaterial).opacity = shownOpacity;
        (runtime.handle.back.material as THREE.MeshPhysicalMaterial).opacity = shownOpacity;

        // --- rotação: cada carta guarda o seu próprio ângulo (userData.spin), nunca partilhado ---
        const inPause = isActive && m === 0;

        if (runtime.opened) {
          // o lock-to-front é só o ponto de partida: assim que o utilizador
          // pega na peça, o arrasto manual ganha prioridade e ela fica onde
          // for largada, nunca volta sozinha para a frente
          const wantsManualControl = i === openIndex && (dragging || manualRotation !== 0);
          if (lockingRotation && i === openIndex && wantsManualControl) {
            lockingRotation = false;
          }
          if (lockingRotation && i === openIndex) {
            runtime.handle.group.rotation.y = THREE.MathUtils.lerp(
              runtime.handle.group.rotation.y,
              lockTargetRotation,
              0.18,
            );
            if (Math.abs(runtime.handle.group.rotation.y - lockTargetRotation) < 0.001) {
              runtime.handle.group.rotation.y = lockTargetRotation;
              lockingRotation = false;
            }
          } else if (wantsManualControl) {
            runtime.handle.group.rotation.y += manualRotation;
            manualRotation = 0;
          }
        } else if (isActive) {
          if (!runtime.wasCentered) {
            // nova peça ativa: entra sempre de frente
            setSpin(runtime, 0);
          }
          if (inPause) {
            let spin = getSpin(runtime);
            if (!reducedMotion) spin += 0.0042;
            spin += manualRotation;
            manualRotation = 0;
            setSpin(runtime, spin);
            runtime.handle.group.rotation.y = spin;
          } else if (dragging) {
            const spin = getSpin(runtime) + manualRotation;
            manualRotation = 0;
            setSpin(runtime, spin);
            runtime.handle.group.rotation.y = spin;
          }
          // fora da pausa (a chegar/a sair): ângulo congelado, sem interpolação
        } else if (runtime.wasCentered) {
          // acabou de sair de cena por completo: repõe a zero, de uma vez (snap)
          setSpin(runtime, 0);
          runtime.handle.group.rotation.y = 0;
        }

        runtime.wasCentered = isActive;

        // fecha sozinho se o utilizador continuar o scroll para longe do ponto onde abriu
        if (runtime.opened && Math.abs(target - openedAtTarget) > 0.01) {
          runtime.opened = false;
          setSpin(runtime, runtime.handle.group.rotation.y);
          openIndex = -1;
        }
      }

      if (activeIndex !== lastAriaIndex) {
        lastAriaIndex = activeIndex;
        const label =
          activeIndex >= 0
            ? `Vitrine 3D interativa: a mostrar ${cards[activeIndex].title}.`
            : `Vitrine 3D interativa de The Vault com ${pieceCount} ${pieceCount === 1 ? "peça" : "peças"} colecionáveis.`;
        renderer.domElement.setAttribute("aria-label", label);
      }

      const activeRuntimeNow = activeIndex >= 0 ? runtimes[activeIndex] : null;
      const inPauseWindow = phase === "chapter" && u >= HOLD_A && u < HOLD_B;
      const revealStep = inPauseWindow
        ? REVEAL_THRESHOLDS.filter((t) => pauseProgress(u) >= t).length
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
      renderer.domElement.removeEventListener("pointercancel", onPointerCancel);
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("visibilitychange", onVisibility);
      for (const runtime of runtimes) runtime.handle.dispose();
      // `dispose()` sozinho liberta os objetos do Three mas pode deixar o contexto GL vivo até à
      // recolha de lixo. O browser tem um limite de contextos em simultâneo e, quando o
      // ultrapassas, mata o mais antigo — que pode muito bem ser o de uma cena ainda à vista.
      // Devolvemo-lo de propósito. O FluidBackground já fazia isto.
      renderer.forceContextLoss();
      renderer.dispose();
      renderer.domElement.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cards]);

  return <div ref={hostRef} className="absolute inset-0" />;
});

export default VaultScene;
