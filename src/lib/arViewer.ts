import { displayTitle, type Card } from "@/lib/cards";

/**
 * The <model-viewer> for "View on your desk" (Pedido 24): its bundled build (with its own three),
 * loaded on demand, and the element set up for AR. Used by DeskView and the hidden /ar-test page.
 */
export type ModelViewerEl = HTMLElement & {
  canActivateAR: boolean;
  activateAR: () => Promise<void>;
};

export const loadViewer = () => import("@google/model-viewer/dist/model-viewer.min.js");

/**
 * WebXR first: on the phones it was tested on, Scene Viewer flashed black and closed even with
 * Google's own sample model, while WebXR in Chrome worked. Scene Viewer and Quick Look (iPhone)
 * stay as fallbacks.
 */
const AR_MODES = "webxr scene-viewer quick-look";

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

export function makeViewer(
  card: Pick<Card, "model_url" | "title">,
  interactive: boolean,
  arModes = AR_MODES,
) {
  const mv = document.createElement("model-viewer") as ModelViewerEl;
  mv.setAttribute("src", card.model_url!);
  mv.setAttribute("alt", displayTitle(card.title));
  mv.setAttribute("ar", "");
  mv.setAttribute("ar-modes", arModes);
  // Starts at real size (the .glb is in metres) but can be pinched bigger.
  mv.setAttribute("ar-scale", "auto");
  mv.setAttribute("ar-placement", "floor");
  mv.setAttribute("environment-image", "neutral");
  mv.setAttribute("shadow-intensity", "1");
  mv.setAttribute("loading", "eager"); // the hidden one is never "visible", so don't wait for it
  if (interactive) {
    mv.setAttribute("camera-controls", "");
    mv.setAttribute("touch-action", "pan-y");
    mv.setAttribute("camera-orbit", "20deg 80deg auto");
  }
  addArGuidance(mv);
  return mv;
}
