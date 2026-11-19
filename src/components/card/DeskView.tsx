import { useEffect, useRef, useState } from "react";
import { Box, Loader2, ScanLine, X } from "lucide-react";
import type { Card } from "@/lib/cards";
import {
  BACK_ORBIT,
  FRONT_ORBIT,
  loadViewer,
  makeViewer,
  setStandVisible,
  type ModelViewerEl,
} from "@/lib/arViewer";

/**
 * "View in 3D" (Pedido 24): the card's real-size .glb (cards.model_url) in a full-screen viewer —
 * turn it with a finger or the mouse, Front / Back to flip to each face. model-viewer (its bundled
 * build) only loads when the viewer opens. On phones with AR, "Try on your desk (beta)" opens it
 * in AR from the same, already loaded viewer, with the acrylic stand shown.
 */
const pill = (on: boolean) =>
  `rounded-full border px-[15px] py-[9px] text-[10px] uppercase tracking-[0.14em] transition-all duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] ${
    on
      ? "border-[var(--neon)] bg-[oklch(0.58_0.24_25/0.12)] text-foreground shadow-[0_0_18px_oklch(0.58_0.24_25/0.18)]"
      : "border-border text-muted-foreground hover:text-foreground"
  }`;

/** Phones and tablets with an AR viewer (Android, iOS / iPadOS). */
function isArDevice() {
  const ua = navigator.userAgent;
  return (
    /Android|iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)
  );
}

export function DeskView({ card }: { card: Card }) {
  const [open, setOpen] = useState(false);
  if (!card.model_url) return null;
  return (
    <div className="desk-view">
      <button
        type="button"
        className="btn-outline-neon inline-flex items-center gap-2 rounded-md px-6 py-3.5 font-semibold"
        onClick={() => setOpen(true)}
      >
        View in 3D
        <Box className="h-4 w-4" aria-hidden />
      </button>
      {open && <Viewer3D card={card} onClose={() => setOpen(false)} />}
    </div>
  );
}

function Viewer3D({ card, onClose }: { card: Card; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const viewer = useRef<ModelViewerEl | null>(null);
  const [ready, setReady] = useState(false);
  const [face, setFace] = useState<"front" | "back">("front");
  const [canAr, setCanAr] = useState(false);
  const [big, setBig] = useState(false);
  const [noAr, setNoAr] = useState(false);
  // Read through a ref: a new onClose from a parent re-render mustn't rebuild the viewer.
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    let alive = true;
    void loadViewer().then(() => {
      if (!alive || !box.current) return;
      const mv = makeViewer(card);
      mv.style.cssText = "width:100%;height:100%;background:transparent";
      mv.addEventListener(
        "load",
        () => {
          if (!alive) return;
          setStandVisible(mv, false); // the stand is for AR only
          setReady(true);
          setCanAr(isArDevice() && mv.canActivateAR);
        },
        { once: true },
      );
      mv.addEventListener("ar-status", (e) => {
        const status = (e as CustomEvent<{ status: string }>).detail.status;
        if (status === "failed") setNoAr(true);
        if (status === "not-presenting" || status === "failed") setStandVisible(mv, false);
      });
      box.current.replaceChildren(mv);
      viewer.current = mv;
    });
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close.current();
    window.addEventListener("keydown", onKey);
    document.documentElement.style.overflow = "hidden";
    return () => {
      alive = false;
      window.removeEventListener("keydown", onKey);
      document.documentElement.style.overflow = "";
    };
  }, [card]);

  const turn = (to: "front" | "back") => {
    setFace(to);
    const mv = viewer.current;
    if (!mv) return;
    mv.removeAttribute("auto-rotate");
    mv.setAttribute("camera-orbit", to === "front" ? FRONT_ORBIT : BACK_ORBIT);
  };

  // Synchronous from the tap: the viewer is already loaded, nothing is awaited before AR.
  const tryOnDesk = () => {
    const mv = viewer.current;
    if (!mv) return;
    setStandVisible(mv, true);
    mv.activateAR().catch(() => {
      setStandVisible(mv, false);
      setNoAr(true);
    });
  };

  return (
    <div className="desk-modal" role="dialog" aria-modal="true" aria-label="The card in 3D">
      <button type="button" className="desk-modal-close" onClick={onClose} aria-label="Close">
        <X className="h-5 w-5" />
      </button>
      {/* The viewer is put in this box by hand, so React keeps nothing else inside it. */}
      <div className="desk-modal-stage">
        <div ref={box} className="h-full w-full" />
        {!ready && <Loader2 className="desk-modal-spin h-6 w-6 animate-spin text-neon" />}
      </div>
      <div className="desk-modal-controls">
        <div className="desk-size" role="radiogroup" aria-label="Side of the card">
          {(["front", "back"] as const).map((f) => (
            <button
              key={f}
              type="button"
              role="radio"
              aria-checked={face === f}
              className={pill(face === f)}
              onClick={() => turn(f)}
            >
              {f === "front" ? "Front" : "Back"}
            </button>
          ))}
        </div>
        {canAr && !noAr && (
          <div className="desk-ar-try">
            <button
              type="button"
              className="btn-outline-neon inline-flex items-center gap-2 rounded-md px-4 py-2.5 text-sm font-semibold"
              onClick={tryOnDesk}
            >
              Try on your desk (beta)
              <ScanLine className="h-4 w-4" aria-hidden />
            </button>
            <div className="desk-size" role="radiogroup" aria-label="Size on your desk">
              {[
                { on: false, label: "Real size" },
                { on: true, label: "Big (3×)" },
              ].map((o) => (
                <button
                  key={o.label}
                  type="button"
                  role="radio"
                  aria-checked={big === o.on}
                  className={pill(big === o.on)}
                  onClick={() => {
                    // Set here, not at the AR tap: changing scale while AR starts trips
                    // model-viewer. On screen the camera reframes, so it looks the same.
                    setBig(o.on);
                    viewer.current?.setAttribute("scale", o.on ? "3 3 3" : "1 1 1");
                  }}
                >
                  {o.label}
                </button>
              ))}
            </div>
            <p className="desk-view-hint font-mono">
              Best on a lit, textured table — move slowly until the card lands.
            </p>
          </div>
        )}
        {noAr && <p className="desk-view-hint font-mono">AR isn&apos;t available on this phone.</p>}
      </div>
    </div>
  );
}
