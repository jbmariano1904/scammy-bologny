import { useEffect, useRef, useState } from "react";
import { Loader2, ScanLine, X } from "lucide-react";
import { QrCode } from "@/components/QrCode";
import { SITE_URL } from "@/lib/site";
import { displayTitle, type Card } from "@/lib/cards";

/**
 * "View on your desk" (Pedido 24): the card's real-size .glb (cards.model_url) in the phone's own
 * AR viewer — Scene Viewer / WebXR on Android, Quick Look on iPhone (model-viewer makes the .usdz
 * from the .glb itself). model-viewer (its bundled build, with its own three) is only loaded on
 * the tap. If AR can't start or is refused, a plain 3D viewer opens in a modal instead.
 * On a computer: a QR code to open the page on a phone.
 */
type ModelViewerEl = HTMLElement & {
  canActivateAR: boolean;
  activateAR: () => Promise<void>;
};

const loadViewer = () => import("@google/model-viewer/dist/model-viewer.min.js");

function makeViewer(card: Pick<Card, "model_url" | "title">, interactive: boolean) {
  const mv = document.createElement("model-viewer") as ModelViewerEl;
  mv.setAttribute("src", card.model_url!);
  mv.setAttribute("alt", displayTitle(card.title));
  mv.setAttribute("ar", "");
  // Google's own viewer first: Chrome's WebXR placed the card tiny and floating (tested on Android).
  mv.setAttribute("ar-modes", "scene-viewer quick-look webxr");
  // Starts at real size (the .glb is in metres) but can be pinched bigger; Scene Viewer gets resizable=true.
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
  return mv;
}

/** Phones and tablets that have an AR viewer (Android, iOS / iPadOS). */
function isArDevice() {
  const ua = navigator.userAgent;
  return (
    /Android|iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)
  );
}

export function DeskView({ card }: { card: Card }) {
  // null until mounted, so the server and the first client render agree.
  const [device, setDevice] = useState<"phone" | "desktop" | null>(null);
  const [loading, setLoading] = useState(false);
  const [modal, setModal] = useState(false);
  const holder = useRef<HTMLDivElement>(null);

  useEffect(() => setDevice(isArDevice() ? "phone" : "desktop"), []);
  if (!card.model_url || !device) return null;

  const open = async () => {
    setLoading(true);
    try {
      await loadViewer();
      const mv = makeViewer(card, false);
      mv.style.cssText = "position:absolute;width:1px;height:1px;opacity:0;pointer-events:none";
      holder.current?.replaceChildren(mv);
      await new Promise<void>((resolve, reject) => {
        mv.addEventListener("load", () => resolve(), { once: true });
        mv.addEventListener("error", () => reject(new Error("model")), { once: true });
        setTimeout(() => reject(new Error("timeout")), 20000);
      });
      if (!mv.canActivateAR) throw new Error("no AR");
      mv.addEventListener("ar-status", (e) => {
        if ((e as CustomEvent<{ status: string }>).detail.status === "failed") setModal(true);
      });
      await mv.activateAR();
    } catch {
      setModal(true);
    } finally {
      setLoading(false);
    }
  };

  if (device === "desktop") {
    return (
      <div className="desk-view desk-view-qr surface-glass">
        <QrCode value={`${SITE_URL}/card/${card.slug}`} label="QR code for this card's page" />
        <p>Open this page on your phone to see the card on your desk.</p>
      </div>
    );
  }

  return (
    <div className="desk-view">
      <button
        type="button"
        className="btn-outline-neon inline-flex items-center gap-2 rounded-md px-6 py-3.5 font-semibold"
        onClick={open}
        disabled={loading}
        aria-busy={loading}
      >
        View on your desk
        {loading ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
        ) : (
          <ScanLine className="h-4 w-4" aria-hidden />
        )}
      </button>
      <p className="desk-view-hint font-mono">Real size. Pinch to make it bigger.</p>
      <div ref={holder} aria-hidden />
      {modal && <DeskModal card={card} onClose={() => setModal(false)} />}
    </div>
  );
}

/** The fallback: the card in 3D, turned with a finger; model-viewer's own AR button if it has one. */
function DeskModal({ card, onClose }: { card: Card; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let alive = true;
    void loadViewer().then(() => {
      if (!alive || !box.current) return;
      const mv = makeViewer(card, true);
      mv.style.cssText = "width:100%;height:100%;background:transparent";
      box.current.replaceChildren(mv);
    });
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      alive = false;
      window.removeEventListener("keydown", onKey);
    };
  }, [card, onClose]);
  return (
    <div className="desk-modal" role="dialog" aria-modal="true" aria-label="The card in 3D">
      <button type="button" className="desk-modal-close" onClick={onClose} aria-label="Close">
        <X className="h-5 w-5" />
      </button>
      <div ref={box} className="desk-modal-stage" />
      <p className="desk-modal-hint font-mono">Drag to turn the card</p>
    </div>
  );
}
