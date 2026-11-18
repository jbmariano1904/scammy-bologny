import { useEffect, useRef, useState } from "react";
import { defaultQuad, isConvex, loadImage, straighten, type Quad } from "@/lib/cardCrop";

const CORNERS = ["top left", "top right", "bottom right", "bottom left"];

/**
 * The photo with the card's outline on top: drag the 4 corners onto the card's own corners (or
 * move them with the arrow keys), then "Use this crop" straightens it to a 5:7 picture.
 */
export function CardCropper({
  file,
  onDone,
  onCancel,
}: {
  file: File;
  onDone: (blob: Blob) => void;
  onCancel: () => void;
}) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [quad, setQuad] = useState<Quad | null>(null);
  const [landscape, setLandscape] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<number | null>(null);

  useEffect(() => {
    let live = true;
    const u = URL.createObjectURL(file);
    setUrl(u);
    loadImage(file)
      .then((i) => {
        if (!live) return;
        setImg(i);
        setQuad(defaultQuad(i.naturalWidth, i.naturalHeight));
      })
      .catch((e: Error) => live && setError(e.message));
    return () => {
      live = false;
      URL.revokeObjectURL(u);
    };
  }, [file]);

  if (error) return <p className="offer-error">{error}</p>;
  if (!img || !quad || !url) return <p className="note">Opening the photo…</p>;

  const W = img.naturalWidth;
  const H = img.naturalHeight;
  const toPhoto = (clientX: number, clientY: number) => {
    const r = box.current!.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(W, ((clientX - r.left) / r.width) * W)),
      y: Math.max(0, Math.min(H, ((clientY - r.top) / r.height) * H)),
    };
  };
  const move = (i: number, p: { x: number; y: number }) =>
    setQuad((q) => (q ? (q.map((c, j) => (j === i ? p : c)) as Quad) : q));
  const step = Math.max(2, Math.round(W / 300));
  const ok = isConvex(quad);

  return (
    <div className="cropper">
      <p className="note">
        Drag the four red corners onto the corners of your card. We straighten it for you.
      </p>
      <div
        ref={box}
        className="cropper-stage"
        style={{ aspectRatio: `${W} / ${H}` }}
        onPointerMove={(e) => {
          if (drag.current === null) return;
          e.preventDefault();
          move(drag.current, toPhoto(e.clientX, e.clientY));
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
      >
        <img src={url} alt="Your photo" draggable={false} />
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
          <polygon
            points={quad.map((p) => `${p.x},${p.y}`).join(" ")}
            className={ok ? "" : "bad"}
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        {quad.map((p, i) => (
          <button
            key={i}
            type="button"
            className="cropper-handle"
            style={{ left: `${(p.x / W) * 100}%`, top: `${(p.y / H) * 100}%` }}
            aria-label={`Card corner, ${CORNERS[i]}. Use the arrow keys to move it.`}
            onPointerDown={(e) => {
              drag.current = i;
              box.current?.setPointerCapture(e.pointerId);
            }}
            onKeyDown={(e) => {
              const d = {
                ArrowLeft: [-1, 0],
                ArrowRight: [1, 0],
                ArrowUp: [0, -1],
                ArrowDown: [0, 1],
              }[e.key];
              if (!d) return;
              e.preventDefault();
              const s = e.shiftKey ? step * 5 : step;
              move(i, {
                x: Math.max(0, Math.min(W, p.x + d[0] * s)),
                y: Math.max(0, Math.min(H, p.y + d[1] * s)),
              });
            }}
          />
        ))}
      </div>
      <div className="cropper-acts">
        <label className="cropper-landscape">
          <input
            type="checkbox"
            checked={landscape}
            onChange={(e) => {
              setLandscape(e.target.checked);
              setQuad(defaultQuad(W, H, e.target.checked));
            }}
          />
          <span>The card lies sideways (landscape)</span>
        </label>
        {!ok && (
          <p className="offer-error">The corners cross over. Put each one on its own corner.</p>
        )}
        <div className="acts">
          <button
            type="button"
            className="buy"
            disabled={busy || !ok}
            onClick={async () => {
              setBusy(true);
              setError(null);
              try {
                onDone(await straighten(img, quad, landscape));
              } catch (e) {
                setError(e instanceof Error ? e.message : "Couldn't straighten the photo.");
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy ? "Straightening…" : "Use this crop"}
          </button>
          <button type="button" className="act" onClick={onCancel} disabled={busy}>
            Choose another photo
          </button>
        </div>
      </div>
    </div>
  );
}
