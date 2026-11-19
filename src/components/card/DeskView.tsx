import { useEffect, useRef, useState } from "react";
import { Loader2, ScanLine, X } from "lucide-react";
import { QrCode } from "@/components/QrCode";
import { SITE_URL } from "@/lib/site";
import type { Card } from "@/lib/cards";
import { loadViewer, makeViewer, type ModelViewerEl } from "@/lib/arViewer";

/**
 * "View on your desk" (Pedido 24): the card's real-size .glb (cards.model_url) in the phone's own
 * AR viewer — Scene Viewer / WebXR on Android, Quick Look on iPhone (model-viewer makes the .usdz
 * from the .glb itself). model-viewer (its bundled build, with its own three) is only loaded on
 * the tap. If AR can't start or is refused, a plain 3D viewer opens in a modal instead.
 * On a computer: a QR code to open the page on a phone.
 */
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
  // "Real size" or "Big (3×)": only on this page, never stored.
  const [big, setBig] = useState(false);
  useEffect(() => {
    viewer.current?.setAttribute("scale", big ? "3 3 3" : "1 1 1");
  }, [big, ready]);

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
          // Off-screen rather than transparent: in WebXR this element becomes the full-screen
          // overlay over the camera, so it must stay visible and touchable then.
          mv.style.cssText = "position:fixed;left:-200vw;top:0;width:2px;height:2px";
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
      <div className="desk-size" role="radiogroup" aria-label="Size on your desk">
        {[
          { big: false, label: "Real size" },
          { big: true, label: "Big (3×)" },
        ].map((o) => (
          <button
            key={o.label}
            type="button"
            role="radio"
            aria-checked={big === o.big}
            onClick={() => setBig(o.big)}
            className={`rounded-full border px-[15px] py-[9px] text-[10px] uppercase tracking-[0.14em] transition-all duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] ${
              big === o.big
                ? "border-[var(--neon)] bg-[oklch(0.58_0.24_25/0.12)] text-foreground shadow-[0_0_18px_oklch(0.58_0.24_25/0.18)]"
                : "border-border text-muted-foreground hover:text-foreground"
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>
      <p className="desk-view-hint font-mono">Real size is small — pick Big to see it up close.</p>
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
