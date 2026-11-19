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
  // The hidden viewer is prepared ahead of the tap: Chrome only follows the intent:// hand-off
  // to Scene Viewer inside the tap's user activation, so the tap itself must not wait for
  // anything (no import, no model download) before calling activateAR().
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false); // the model or the viewer didn't load
  // Tapped before it was ready: spinner, then "Tap again to open" — AR never opens outside a tap.
  const [waiting, setWaiting] = useState(false);
  // The 3D viewer instead; "no-ar" adds "AR isn't available on this phone."
  const [modal, setModal] = useState<null | "viewer" | "no-ar">(null);
  const holder = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const viewer = useRef<ModelViewerEl | null>(null);

  useEffect(() => {
    setDevice(isArDevice() ? "phone" : "desktop");
    // Scene Viewer missing (no ARCore): Chrome comes back to the page with this hash. If the page
    // was reloaded on the way back, model-viewer isn't there to report it, so we read it here.
    if (window.location.hash === "#model-viewer-no-ar-fallback") {
      history.replaceState(null, "", window.location.pathname + window.location.search);
      setModal("no-ar");
    }
  }, []);

  useEffect(() => {
    if (device !== "phone" || !card.model_url) return;
    let started = false;
    let alive = true;
    const prepare = () => {
      if (started) return;
      started = true;
      void loadViewer()
        .then(() => {
          if (!alive || !holder.current) return;
          const mv = makeViewer(card, false);
          mv.style.cssText = "position:absolute;width:1px;height:1px;opacity:0;pointer-events:none";
          mv.addEventListener("load", () => alive && setReady(true), { once: true });
          mv.addEventListener("error", () => alive && setFailed(true), { once: true });
          // Also covers the #model-viewer-no-ar-fallback return while the page stayed open.
          mv.addEventListener("ar-status", (e) => {
            if ((e as CustomEvent<{ status: string }>).detail.status === "failed")
              setModal("no-ar");
          });
          holder.current.replaceChildren(mv);
          viewer.current = mv;
        })
        .catch(() => alive && setFailed(true));
    };
    // Whichever comes first: the page going idle, or the button scrolling into view.
    const hasIdle = typeof window.requestIdleCallback === "function";
    const idle = hasIdle
      ? window.requestIdleCallback(prepare, { timeout: 4000 })
      : setTimeout(prepare, 2000);
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) prepare();
    });
    if (button.current) io.observe(button.current);
    return () => {
      alive = false;
      io.disconnect();
      if (hasIdle) window.cancelIdleCallback(idle as number);
      else clearTimeout(idle);
      viewer.current = null;
      setReady(false);
      setFailed(false);
      setWaiting(false);
    };
  }, [device, card]);

  if (!card.model_url || !device) return null;

  // Synchronous on purpose: activateAR() is called straight from the tap, nothing awaited first.
  const open = () => {
    const mv = viewer.current;
    if (failed) return setModal("viewer");
    if (!ready || !mv) return setWaiting(true);
    setWaiting(false);
    if (!mv.canActivateAR) return setModal("no-ar");
    mv.activateAR().catch(() => setModal("no-ar"));
  };
  const busy = waiting && !ready && !failed;
  const label = waiting && ready ? "Tap again to open" : "View on your desk";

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
        ref={button}
        type="button"
        className="btn-outline-neon inline-flex items-center gap-2 rounded-md px-6 py-3.5 font-semibold"
        onClick={open}
        aria-busy={busy}
      >
        {label}
        {busy ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
        ) : (
          <ScanLine className="h-4 w-4" aria-hidden />
        )}
      </button>
      <p className="desk-view-hint font-mono">Real size. Pinch to make it bigger.</p>
      <div ref={holder} aria-hidden />
      {modal && <DeskModal card={card} noAr={modal === "no-ar"} onClose={() => setModal(null)} />}
    </div>
  );
}

/** The fallback: the card in 3D, turned with a finger; model-viewer's own AR button if it has one. */
function DeskModal({ card, noAr, onClose }: { card: Card; noAr: boolean; onClose: () => void }) {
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
      <p className="desk-modal-hint font-mono">
        {noAr && (
          <>
            AR isn&apos;t available on this phone.
            <br />
          </>
        )}
        Drag to turn the card
      </p>
    </div>
  );
}
