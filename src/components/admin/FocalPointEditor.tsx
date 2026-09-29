import { useRef, useState } from "react";
import { Plus, Trash2, X } from "lucide-react";
import type { FocalPoint } from "@/lib/cards";
import { AdminModal } from "./AdminModal";

const KINDS: FocalPoint["k"][] = ["rookie", "serial", "auto", "patch", "finish"];
const MIN_Z = 1.5;
const MAX_Z = 6;

function outOfBounds(p: FocalPoint) {
  // The dive shows a slice of size (100/z)% centered on the point — if that slice would run
  // past the card's edge, the framing is invalid and must be flagged, not silently clipped.
  const half = 50 / p.z;
  return p.x - half < 0 || p.x + half > 100 || p.y - half < 0 || p.y + half > 100;
}

/**
 * Three-column admin editor for the card "dive": draggable markers on a 10% grid, a live
 * preview using the exact same framing formula as the public card page (see CardDive.tsx's
 * header comment), and an editable list of point titles/text. Operates on in-memory
 * `points`/`diveEnabled` and reports changes upward — the surrounding CardEditor form owns
 * persistence via the normal card save flow.
 */
export function FocalPointEditor({
  imageUrl,
  points,
  diveEnabled,
  onChange,
  onToggleDive,
  onClose,
}: {
  imageUrl: string;
  points: FocalPoint[];
  diveEnabled: boolean;
  onChange: (points: FocalPoint[]) => void;
  onToggleDive: (enabled: boolean) => void;
  onClose: () => void;
}) {
  const [activeIndex, setActiveIndex] = useState(points.length > 0 ? 0 : -1);
  const stageRef = useRef<HTMLDivElement>(null);
  const dragIndex = useRef<number | null>(null);

  const active = activeIndex >= 0 ? points[activeIndex] : null;

  const update = (i: number, patch: Partial<FocalPoint>) => {
    onChange(points.map((p, idx) => (idx === i ? { ...p, ...patch } : p)));
  };

  const addPoint = () => {
    const next: FocalPoint = { k: "rookie", x: 50, y: 50, z: 2, title: "New point", text: "" };
    onChange([...points, next]);
    setActiveIndex(points.length);
  };

  const removePoint = (i: number) => {
    onChange(points.filter((_, idx) => idx !== i));
    setActiveIndex((cur) => (cur === i ? -1 : cur > i ? cur - 1 : cur));
  };

  const xyFromEvent = (e: { clientX: number; clientY: number }) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return null;
    const x = Math.min(100, Math.max(0, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.min(100, Math.max(0, ((e.clientY - rect.top) / rect.height) * 100));
    return { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 };
  };

  const onStagePointerDown = (i: number) => (e: React.PointerEvent) => {
    e.stopPropagation();
    dragIndex.current = i;
    setActiveIndex(i);
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onStagePointerMove = (e: React.PointerEvent) => {
    if (dragIndex.current === null) return;
    const xy = xyFromEvent(e);
    if (xy) update(dragIndex.current, xy);
  };
  const onStagePointerUp = () => {
    dragIndex.current = null;
  };

  const previewTransform = active
    ? `scale(${active.z}) translate(calc(50% - ${active.x}%), calc(50% - ${active.y}%))`
    : undefined;

  return (
    <AdminModal label="Focal points" onClose={onClose} size="full">
      <div className="flex items-center justify-between border-b border-border bg-background px-6 py-4">
        <div className="flex items-center gap-4">
          <h2 className="display-font text-xl font-bold text-chrome">Focal points</h2>
          <label className="inline-flex items-center gap-2 text-sm text-muted-foreground">
            <input
              type="checkbox"
              checked={diveEnabled}
              onChange={(e) => onToggleDive(e.target.checked)}
              className="h-4 w-4 accent-[var(--neon)]"
            />
            Dive enabled
          </label>
        </div>
        <button
          onClick={onClose}
          className="h-9 w-9 inline-flex items-center justify-center rounded border border-border hover:text-neon"
          aria-label="Close"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="grid flex-1 grid-cols-1 gap-4 overflow-y-auto p-4 lg:grid-cols-3">
        {/* Column 1: draggable markers on a 10% grid */}
        <div className="flex flex-col gap-2">
          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
            Card — drag markers
          </p>
          <div
            ref={stageRef}
            onPointerMove={onStagePointerMove}
            onPointerUp={onStagePointerUp}
            className="relative aspect-[3/4] w-full select-none overflow-hidden rounded-md border border-border bg-black"
            style={{
              backgroundImage:
                "linear-gradient(rgba(255,255,255,.12) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.12) 1px, transparent 1px)",
              backgroundSize: "10% 10%",
            }}
          >
            {imageUrl && (
              <img src={imageUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
            )}
            {points.map((p, i) => (
              <button
                key={i}
                onPointerDown={onStagePointerDown(i)}
                className={`absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 cursor-grab rounded-full border-2 active:cursor-grabbing ${
                  i === activeIndex
                    ? "border-white bg-[var(--neon)] shadow-[0_0_10px_var(--neon)]"
                    : outOfBounds(p)
                      ? "border-red-500 bg-red-500/70"
                      : "border-white/70 bg-[var(--neon)]/70"
                }`}
                style={{ left: `${p.x}%`, top: `${p.y}%` }}
                aria-label={`Point ${i + 1}: ${p.title}`}
              />
            ))}
          </div>
          <button
            onClick={addPoint}
            className="inline-flex items-center gap-2 self-start rounded-md border border-border px-3 py-2 text-sm text-muted-foreground hover:border-[var(--neon)] hover:text-neon"
          >
            <Plus className="h-4 w-4" /> Add point
          </button>
        </div>

        {/* Column 2: live preview using the exact public-page framing formula */}
        <div className="flex flex-col gap-2">
          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Live preview</p>
          <div className="relative aspect-[3/4] w-full overflow-hidden rounded-md border border-border bg-black">
            {imageUrl && active && (
              <img
                src={imageUrl}
                alt=""
                className="absolute inset-0 h-full w-full object-cover"
                style={{ transformOrigin: "50% 50%", transform: previewTransform }}
              />
            )}
            {!active && (
              <div className="absolute inset-0 flex items-center justify-center text-xs text-muted-foreground">
                Select a point
              </div>
            )}
          </div>
          {active && (
            <div className="space-y-3 rounded-md border border-border p-3">
              <div>
                <label className="text-xs text-muted-foreground">Zoom {active.z.toFixed(2)}×</label>
                <input
                  type="range"
                  min={MIN_Z}
                  max={MAX_Z}
                  step={0.01}
                  value={active.z}
                  onChange={(e) => update(activeIndex, { z: Number(e.target.value) })}
                  className="w-full accent-[var(--neon)]"
                />
              </div>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <span>Fine nudge:</span>
                {(
                  [
                    ["x", -0.5],
                    ["x", 0.5],
                    ["y", -0.5],
                    ["y", 0.5],
                  ] as const
                ).map(([axis, delta], idx) => (
                  <button
                    key={idx}
                    onClick={() =>
                      update(activeIndex, {
                        [axis]: Math.min(100, Math.max(0, active[axis] + delta)),
                      } as Partial<FocalPoint>)
                    }
                    className="rounded border border-border px-2 py-1 hover:border-[var(--neon)] hover:text-neon"
                  >
                    {axis}
                    {delta > 0 ? "+" : ""}
                    {delta}%
                  </button>
                ))}
              </div>
              {outOfBounds(active) && (
                <p className="text-xs font-semibold text-red-500">
                  This framing crops outside the card at this zoom — move the point or lower the
                  zoom.
                </p>
              )}
            </div>
          )}
        </div>

        {/* Column 3: editable list */}
        <div className="flex flex-col gap-2">
          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Points</p>
          <div className="flex flex-col gap-3">
            {points.map((p, i) => (
              <div
                key={i}
                onClick={() => setActiveIndex(i)}
                className={`cursor-pointer rounded-md border p-3 ${
                  i === activeIndex ? "border-[var(--neon)]" : "border-border"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <select
                    value={p.k}
                    onChange={(e) => update(i, { k: e.target.value })}
                    className="rounded border border-border bg-background px-2 py-1 text-xs"
                  >
                    {KINDS.map((k) => (
                      <option key={k} value={k}>
                        {k}
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      removePoint(i);
                    }}
                    className="text-muted-foreground hover:text-red-500"
                    aria-label="Remove point"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <input
                  value={p.title}
                  onChange={(e) => update(i, { title: e.target.value })}
                  placeholder="Title"
                  className="mt-2 w-full rounded border border-border bg-background px-2 py-1.5 text-sm"
                />
                <textarea
                  value={p.text}
                  onChange={(e) => update(i, { text: e.target.value })}
                  placeholder="Text"
                  rows={2}
                  className="mt-2 w-full rounded border border-border bg-background px-2 py-1.5 text-sm"
                />
              </div>
            ))}
            {points.length === 0 && (
              <p className="text-sm text-muted-foreground">No points yet — add one on the card.</p>
            )}
          </div>
        </div>
      </div>
    </AdminModal>
  );
}
