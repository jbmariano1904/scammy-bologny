import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from "react";
import { Search, X } from "lucide-react";
import { resolveImage, squish, type Card } from "@/lib/cards";

const ZOOM = 2.5;
/** Below this (longest side, px) a 2.5× lens only shows blur, so the loupe stays off. */
const MIN_SIDE = 1200;
/** The lens is a square this wide, as a fraction of the picture's width. */
const LENS = 0.46;

const CORNERS = [
  { label: "Top-left", x: 0.1, y: 0.08 },
  { label: "Top-right", x: 0.9, y: 0.08 },
  { label: "Bottom-left", x: 0.1, y: 0.92 },
  { label: "Bottom-right", x: 0.9, y: 0.92 },
];

type Size = { w: number; h: number };

/** Natural size of an image; {0,0} when it fails to load. A URL the page already shows is a cache hit. */
function useImageSize(src: string | null): Size | null {
  const [state, setState] = useState<{ src: string; size: Size } | null>(null);
  useEffect(() => {
    if (!src) return;
    const img = new Image();
    img.onload = () => setState({ src, size: { w: img.naturalWidth, h: img.naturalHeight } });
    img.onerror = () => setState({ src, size: { w: 0, h: 0 } });
    img.src = src;
    return () => {
      img.onload = img.onerror = null;
    };
  }, [src]);
  return state && state.src === src ? state.size : null;
}

const sharpEnough = (s: Size | null) => !!s && Math.max(s.w, s.h) >= MIN_SIDE;

/**
 * What the lens magnifies for one side of the card. The scan wins when there is one, but it is
 * only fetched once the visitor has used the loupe (`used`).
 * ponytail: a scan is trusted to show the same framing as the photo when their proportions match
 * within 4%; if scans ever get cropped differently at the same ratio, store a crop box per card.
 */
function useLensSource(photo: string | null, scan: string | null, used: boolean) {
  const hasScan = !!scan && scan !== photo;
  const photoSize = useImageSize(photo);
  const scanSize = useImageSize(hasScan && used ? scan : null);
  const scanFits =
    sharpEnough(scanSize) &&
    !!photoSize?.h &&
    Math.abs(scanSize!.w / scanSize!.h / (photoSize.w / photoSize.h) - 1) < 0.04;
  const src = scanFits ? scan : sharpEnough(photoSize) ? photo : null;
  // An untried scan gets the benefit of the doubt: its size is unknown until someone uses the loupe.
  return {
    src,
    zoomable: !!src || (hasScan && !scanSize),
    // "Jump to" a corner only means something on an edge-to-edge scan: on a photo of the card
    // on its stand, the picture's corners are the table.
    corners: hasScan && (!scanSize || scanFits),
  };
}

function cardSides(card: Card) {
  const front = resolveImage(card.image_url);
  // Same rule as the vault: the back is the back scan, or the first extra photo.
  const backScan = card.scan_back_url?.trim() || null;
  const back = card.extra_images?.[0] ? resolveImage(card.extra_images[0]) : backScan;
  return { front, frontScan: card.scan_front_url?.trim() || null, back, backScan };
}

/**
 * The card's main picture with a condition loupe on top: the lens follows the mouse, a tap drops
 * it on that spot (no dragging, so the page keeps scrolling), and "Jump to" sends it to a corner.
 * When the picture is too small to magnify, this is just the picture.
 */
export function CardLoupe({ card }: { card: Card }) {
  const sides = cardSides(card);
  const [side, setSide] = useState<"front" | "back">("front");
  const [used, setUsed] = useState(false);
  const [point, setPoint] = useState<{ x: number; y: number } | null>(null);
  // While the mouse drives the lens it must not glide; jumps and taps do.
  const [live, setLive] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<Size>({ w: 0, h: 0 });

  const frontLens = useLensSource(sides.front, sides.frontScan, used);
  const showingBack = side === "back" && !!sides.back;
  const backLens = useLensSource(
    showingBack ? sides.back : null,
    showingBack ? sides.backScan : null,
    used,
  );
  const lens = showingBack ? backLens : frontLens;

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setBox({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
    // The box only exists once the picture is known to be zoomable.
  }, [frontLens.zoomable]);

  const place = (x: number, y: number, follow: boolean) => {
    setUsed(true);
    setLive(follow);
    setPoint({ x: Math.min(1, Math.max(0, x)), y: Math.min(1, Math.max(0, y)) });
  };
  const fromEvent = (e: MouseEvent | PointerEvent, follow: boolean) => {
    const r = e.currentTarget.getBoundingClientRect();
    place((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height, follow);
  };

  const image = (
    <img
      className="card-flight"
      src={showingBack ? sides.back! : sides.front}
      alt={squish(card.title) + (showingBack ? " (back)" : "")}
    />
  );

  if (!frontLens.zoomable) return <div className="stillbox">{image}</div>;

  const size = box.w * LENS;
  // The lens stays inside the picture; what it shows stays centred on the point, so a corner
  // sits in the middle of the lens with nothing around it.
  const left = point ? Math.min(box.w - size, Math.max(0, point.x * box.w - size / 2)) : 0;
  const top = point ? Math.min(box.h - size, Math.max(0, point.y * box.h - size / 2)) : 0;

  return (
    <div className="loupe">
      <div
        ref={boxRef}
        className={`stillbox${lens.zoomable ? " zoomable" : ""}`}
        onPointerMove={(e) => e.pointerType === "mouse" && lens.zoomable && fromEvent(e, true)}
        onPointerLeave={(e) => e.pointerType === "mouse" && setPoint(null)}
        onClick={(e) => lens.zoomable && fromEvent(e, false)}
      >
        {image}
        {lens.src && point && box.w > 0 && (
          <div
            className={`lens${live ? " live" : ""}`}
            aria-hidden
            style={{
              width: size,
              height: size,
              transform: `translate(${left}px, ${top}px)`,
              backgroundImage: `url("${lens.src}")`,
              backgroundSize: `${box.w * ZOOM}px ${box.h * ZOOM}px`,
              backgroundPosition: `${size / 2 - point.x * box.w * ZOOM}px ${size / 2 - point.y * box.h * ZOOM}px`,
            }}
          />
        )}
      </div>

      <div className="loupe-controls">
        {sides.back && (
          <div className="loupe-row" role="group" aria-label="Card side">
            {(["front", "back"] as const).map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={side === s}
                className={`loupe-pill${side === s ? " badge-neon" : ""}`}
                onClick={() => {
                  setSide(s);
                  setPoint(null);
                }}
              >
                {s === "front" ? "Front" : "Back"}
              </button>
            ))}
          </div>
        )}
        {lens.zoomable && lens.corners && (
          <div className="loupe-row" role="group" aria-label="Jump to a corner">
            <span className="loupe-label font-mono">Jump to</span>
            {CORNERS.map((c) => {
              const on = !live && point?.x === c.x && point?.y === c.y;
              return (
                <button
                  key={c.label}
                  type="button"
                  aria-pressed={on}
                  className={`loupe-pill${on ? " badge-neon" : ""}`}
                  onClick={() => (on ? setPoint(null) : place(c.x, c.y, false))}
                >
                  {c.label}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * For cards with the dive on the page: the dive owns its picture (scroll-driven transform), so
 * the loupe opens in its own panel instead of sitting on top of it.
 */
export function CardInspect({ card }: { card: Card }) {
  const sides = cardSides(card);
  const { zoomable } = useLensSource(sides.front, sides.frontScan, false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  // The native <dialog> traps focus and closes on Esc by itself; it doesn't stop the page
  // behind from scrolling, so that is done here.
  useEffect(() => {
    if (!open) return;
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = "";
    };
  }, [open]);
  if (!zoomable) return null;
  return (
    <>
      <button
        type="button"
        className="inspect"
        onClick={() => {
          setOpen(true);
          dialogRef.current?.showModal();
        }}
      >
        <Search className="h-3.5 w-3.5" /> Inspect
      </button>
      <dialog
        ref={dialogRef}
        className="card-fiche inspect-panel"
        aria-label="Check every corner"
        onClose={() => setOpen(false)}
        // The dialog has no padding of its own, so a click that lands on it is on the backdrop.
        onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
      >
        <div className="inspect-body">
          <div className="inspect-head">
            <span className="display-font">Check every corner</span>
            <button type="button" aria-label="Close" onClick={() => dialogRef.current?.close()}>
              <X className="h-4 w-4" />
            </button>
          </div>
          {open && <CardLoupe card={card} />}
        </div>
      </dialog>
    </>
  );
}
