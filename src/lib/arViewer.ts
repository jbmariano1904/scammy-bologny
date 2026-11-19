import { displayTitle, type Card } from "@/lib/cards";

/**
 * The <model-viewer> for "View in 3D" (Pedido 24): its bundled build (with its own three), loaded
 * when the 3D view opens, set up for the on-screen view and for "Try on your desk" (AR, beta).
 */
export type ModelViewerEl = HTMLElement & {
  canActivateAR: boolean;
  activateAR: () => Promise<void>;
  loaded: boolean;
  model?: {
    materials: {
      name: string;
      pbrMetallicRoughness: {
        baseColorFactor: [number, number, number, number];
        setBaseColorFactor: (rgba: [number, number, number, number]) => void;
      };
    }[];
  };
};

/** Material name of the acrylic stand in the .glb (cardModel.ts) — hidden on screen, shown in AR. */
export const STAND_MATERIAL = "stand";

export const loadViewer = () => import("@google/model-viewer/dist/model-viewer.min.js");

/**
 * WebXR first: on the phones it was tested on, Scene Viewer flashed black and closed even with
 * Google's own sample model, while WebXR in Chrome worked. Scene Viewer and Quick Look (iPhone)
 * stay as fallbacks.
 */
const AR_MODES = "webxr scene-viewer quick-look";

export const FRONT_ORBIT = "0deg 78deg auto";
export const BACK_ORBIT = "180deg 78deg auto";

/**
 * In WebXR the <model-viewer> element itself is the overlay drawn over the camera, so its own
 * children show there: the "find a surface" prompt (slot ar-prompt — model-viewer shows it until
 * the card is placed) and, once, the gesture hint after it lands.
 */
function addArGuidance(mv: ModelViewerEl) {
  const prompt = document.createElement("div");
  prompt.slot = "ar-prompt";
  prompt.className = "desk-ar-prompt";
  prompt.innerHTML =
    '<span class="desk-ar-phone" aria-hidden="true"></span><p>Move your phone slowly over the table</p>';
  mv.append(prompt);
  let hinted = false;
  mv.addEventListener("ar-status", (e) => {
    if ((e as CustomEvent<{ status: string }>).detail.status !== "object-placed" || hinted) return;
    hinted = true;
    const hint = document.createElement("p");
    hint.className = "desk-ar-hint";
    hint.textContent = "Drag to move · pinch to resize";
    mv.append(hint);
    setTimeout(() => hint.remove(), 4000);
  });
}

/** The 3D view: the card from the front, turning slowly until the first touch. */
export function makeViewer(card: Pick<Card, "model_url" | "title">) {
  const mv = document.createElement("model-viewer") as ModelViewerEl;
  mv.setAttribute("src", card.model_url!);
  mv.setAttribute("alt", displayTitle(card.title));
  mv.setAttribute("camera-controls", "");
  mv.setAttribute("touch-action", "pan-y");
  mv.setAttribute("camera-orbit", FRONT_ORBIT);
  mv.setAttribute("auto-rotate", "");
  mv.setAttribute("auto-rotate-delay", "0");
  mv.setAttribute("rotation-per-second", "14deg");
  mv.setAttribute("interaction-prompt", "none");
  mv.setAttribute("environment-image", "neutral");
  mv.setAttribute("shadow-intensity", "1");
  mv.setAttribute("shadow-softness", "0.5");
  mv.setAttribute("ar", "");
  mv.setAttribute("ar-modes", AR_MODES);
  // Starts at real size (the .glb is in metres) but can be pinched bigger.
  mv.setAttribute("ar-scale", "auto");
  mv.setAttribute("ar-placement", "floor");
  // The first touch stops the turning for good.
  mv.addEventListener("camera-change", (e) => {
    if ((e as CustomEvent<{ source: string }>).detail.source === "user-interaction")
      mv.removeAttribute("auto-rotate");
  });
  addArGuidance(mv);
  return mv;
}

/**
 * The acrylic stand is in the .glb for AR only: on screen it's made fully transparent (its
 * materials' alpha), and put back just before AR starts — same file, so the tap that opens AR
 * never waits for another download.
 */
export function setStandVisible(mv: ModelViewerEl, visible: boolean) {
  for (const m of mv.model?.materials ?? []) {
    if (!m.name.startsWith(STAND_MATERIAL)) continue;
    const pbr = m.pbrMetallicRoughness;
    const stored = (m as unknown as { __alpha?: number }).__alpha;
    if (stored === undefined)
      (m as unknown as { __alpha: number }).__alpha = pbr.baseColorFactor[3];
    const [r, g, b] = pbr.baseColorFactor;
    const alpha = (m as unknown as { __alpha: number }).__alpha;
    pbr.setBaseColorFactor([r, g, b, visible ? alpha : 0]);
  }
}
