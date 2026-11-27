import { useCallback, useRef, useState } from "react";
import { ImagePlus, Loader2, Upload, X, Crop as CropIcon, Check } from "lucide-react";
import Cropper, { type Area } from "react-easy-crop";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { resolveImage } from "@/lib/cards";
import { AdminModal } from "@/components/admin/AdminModal";
import { MAX_LONG_EDGE, THUMB_LONG_EDGE, type CardFormat } from "@/lib/cardFormats";
import { encodeImage, imageWarnings, loadImage } from "@/lib/imageUpload";
import { opaqueArea, trimLabel } from "@/lib/photoTrim";

const BUCKET = "card-images";
const BADGE_EDGE = 1024;

// "free" and "keep" have no fixed ratio: they follow the photo's own proportion. react-easy-crop
// can't drag a free-form box, so "Free" is zoom/pan at the photo's ratio and "Keep as is" skips
// the crop entirely.
type AspectKey = "free" | "keep" | "card" | "wideCard" | "slab" | "square" | "wide";

const ASPECTS: Record<AspectKey, { label: string; value: number | undefined }> = {
  free: { label: "Free", value: undefined },
  keep: { label: "Keep as is", value: undefined },
  card: { label: "3:4", value: 3 / 4 },
  wideCard: { label: "4:3", value: 4 / 3 },
  slab: { label: "3:5", value: 3 / 5 },
  square: { label: "Square 1:1", value: 1 },
  wide: { label: "Wide 16:9", value: 16 / 9 },
};

function randomBase(): string {
  const date = new Date();
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, "0");
  const rand =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : Math.random().toString(36).slice(2);
  return `${yyyy}/${mm}/${rand}`;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });
}

export function ImageUploader({
  value,
  onChange,
  format,
  badge,
  cardPhoto,
}: {
  value: string;
  onChange: (url: string) => void;
  /** Card photos only: enables the ratio warning for the piece's format. */
  format?: CardFormat;
  /** Pedido 25, card-show badges: always cropped square, kept as PNG (transparency intact). */
  badge?: boolean;
  /** Pedido 29, photos of a card: the scanner's transparent margin is removed before the crop. */
  cardPhoto?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [cropSrc, setCropSrc] = useState<string | null>(null);
  // Pedido 29: the open crop's border removal (the trimmed copy is a blob: URL) and the note
  // shown next to the photo once it's uploaded.
  const [trim, setTrim] = useState<{ label: string; original: string } | null>(null);
  const [trimNote, setTrimNote] = useState<string | null>(null);

  const closeCrop = useCallback(() => {
    if (trim && cropSrc?.startsWith("blob:")) URL.revokeObjectURL(cropSrc);
    setCropSrc(null);
    setTrim(null);
  }, [trim, cropSrc]);

  /** Opens the crop, for a card photo on the copy without the transparent margin. */
  const openCrop = useCallback(
    async (src: string) => {
      setTrim(null);
      if (!cardPhoto) return setCropSrc(src);
      try {
        const img = await loadImage(src);
        const box = opaqueArea(img, (m) => toast.warning(m));
        if (!box) return setCropSrc(src);
        const canvas = document.createElement("canvas");
        canvas.width = box.width;
        canvas.height = box.height;
        canvas
          .getContext("2d")
          ?.drawImage(img, box.x, box.y, box.width, box.height, 0, 0, box.width, box.height);
        // PNG keeps the alpha of rounded corners; encodeImage makes the WebP afterwards.
        const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/png"));
        if (!blob) return setCropSrc(src);
        setTrim({ label: trimLabel(box, img.naturalWidth, img.naturalHeight), original: src });
        setCropSrc(URL.createObjectURL(blob));
      } catch {
        setCropSrc(src); // unreadable: the crop works on it as it is
      }
    },
    [cardPhoto],
  );

  const onPick = useCallback(
    async (file: File) => {
      if (!file.type.startsWith("image/")) {
        toast.error("That file isn't an image.");
        return;
      }
      const dataUrl = await readFileAsDataUrl(file);
      await openCrop(dataUrl);
    },
    [openCrop],
  );

  const uploadImage = useCallback(
    async (img: HTMLImageElement, area: Area, trimmed: string | null) => {
      setUploading(true);
      try {
        const { blob } = badge
          ? await encodeImage(img, area, BADGE_EDGE, "image/png")
          : await encodeImage(img, area, MAX_LONG_EDGE);
        const base = badge ? `badges/${randomBase()}` : randomBase();
        const key = `${base}.${blob.type === "image/webp" ? "webp" : blob.type === "image/png" ? "png" : "jpg"}`;
        const upload = (path: string, body: Blob) =>
          supabase.storage.from(BUCKET).upload(path, body, {
            cacheControl: "31536000",
            contentType: body.type,
            upsert: false,
          });
        const { error: uploadError } = await upload(key, blob);
        if (uploadError) throw uploadError;
        // Listing thumbnail next to it (see cardThumb). Best-effort: listings fall back to the
        // original when it's missing, so a failure here never blocks the upload.
        if (!badge && blob.type === "image/webp") {
          const thumb = await encodeImage(img, area, THUMB_LONG_EDGE);
          if (thumb.blob.type === "image/webp") await upload(`${base}.w800.webp`, thumb.blob);
        }
        const { data } = supabase.storage.from(BUCKET).getPublicUrl(key);
        setTrimNote(trimmed);
        onChange(data.publicUrl);
        toast.success("Image uploaded");
      } catch (e: unknown) {
        const message = e instanceof Error ? e.message : "Upload failed";
        toast.error(message);
      } finally {
        setUploading(false);
      }
    },
    [onChange, badge],
  );

  const onDrop = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      setDragOver(false);
      const file = e.dataTransfer.files?.[0];
      if (file) void onPick(file);
    },
    [onPick],
  );

  const previewUrl = value ? resolveImage(value) : "";

  return (
    <div className="space-y-3">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        role="button"
        tabIndex={0}
        aria-label="Upload card image"
        className={`relative cursor-pointer rounded-xl border-2 border-dashed p-4 transition-colors ${
          dragOver
            ? "border-[var(--neon)] bg-[oklch(0.58_0.24_25/0.08)]"
            : "border-border hover:border-[var(--neon)]"
        }`}
      >
        {previewUrl ? (
          <div className="flex items-center gap-4">
            <img
              src={previewUrl}
              alt="Card preview"
              className="h-32 w-24 object-cover rounded-md border border-border"
            />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-chrome-bright">Image attached</p>
              <p className="text-xs text-muted-foreground truncate mt-1">{value}</p>
              {trimNote && (
                <p
                  className="mt-1 font-mono text-[11px] text-muted-foreground"
                  data-testid="trim-note"
                >
                  Transparent border removed ({trimNote})
                </p>
              )}
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    inputRef.current?.click();
                  }}
                  className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded border border-border hover:border-[var(--neon)] hover:text-neon"
                >
                  <Upload className="h-3 w-3" /> Replace
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    void openCrop(previewUrl);
                  }}
                  className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded border border-border hover:border-[var(--neon)] hover:text-neon"
                  title="Re-crop existing image"
                >
                  <CropIcon className="h-3 w-3" /> Crop
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setTrimNote(null);
                    onChange("");
                  }}
                  className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded border border-border hover:border-destructive hover:text-destructive"
                >
                  <X className="h-3 w-3" /> Remove
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center text-center py-8">
            {uploading ? (
              <Loader2 className="h-6 w-6 text-neon animate-spin" />
            ) : (
              <ImagePlus className="h-6 w-6 text-neon" />
            )}
            <p className="mt-3 text-sm font-medium text-chrome-bright">
              {uploading ? "Uploading…" : "Drop an image here, or click to browse"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              PNG, JPG, WEBP, any size · you'll crop it next
            </p>
          </div>
        )}

        {uploading && previewUrl && (
          <div className="absolute inset-0 rounded-xl bg-black/50 flex items-center justify-center">
            <Loader2 className="h-6 w-6 text-neon animate-spin" />
          </div>
        )}

        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void onPick(file);
            e.target.value = "";
          }}
        />
      </div>

      <details className="text-xs text-muted-foreground">
        <summary className="cursor-pointer hover:text-neon">Or paste an image URL</summary>
        <input
          type="url"
          placeholder="https://..."
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="mt-2 flex h-10 w-full rounded-md border border-border bg-card/40 px-3 text-sm text-chrome-bright placeholder:text-muted-foreground focus:border-[var(--neon)] focus:outline-none focus:ring-1 focus:ring-[var(--neon)]"
        />
      </details>

      {cropSrc && (
        <CropModal
          key={cropSrc}
          src={cropSrc}
          format={format}
          squareOnly={badge}
          trimmed={trim?.label}
          onKeepBorder={
            trim
              ? () => {
                  // The owner's call: crop the original, margin and all.
                  URL.revokeObjectURL(cropSrc);
                  setCropSrc(trim.original);
                  setTrim(null);
                }
              : undefined
          }
          onCancel={closeCrop}
          onConfirm={async (area) => {
            try {
              const img = await loadImage(cropSrc);
              const trimmed = trim?.label ?? null;
              closeCrop();
              await uploadImage(img, area, trimmed);
            } catch (e: unknown) {
              const message = e instanceof Error ? e.message : "Crop failed";
              toast.error(message);
            }
          }}
        />
      )}
    </div>
  );
}

function CropModal({
  src,
  format,
  squareOnly,
  trimmed,
  onKeepBorder,
  onCancel,
  onConfirm,
}: {
  src: string;
  format?: CardFormat;
  squareOnly?: boolean;
  /** Set when the transparent border was already removed (Pedido 29), e.g. "12 px". */
  trimmed?: string;
  onKeepBorder?: () => void;
  onCancel: () => void;
  onConfirm: (area: Area) => void | Promise<void>;
}) {
  const [aspectKey, setAspectKey] = useState<AspectKey>(squareOnly ? "square" : "free");
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [areaPixels, setAreaPixels] = useState<Area | null>(null);
  const [natural, setNatural] = useState<{ width: number; height: number } | null>(null);
  const [busy, setBusy] = useState(false);

  const onCropComplete = useCallback((_: Area, pixels: Area) => {
    setAreaPixels(pixels);
  }, []);

  const keep = aspectKey === "keep";
  const area: Area | null = keep
    ? natural && { x: 0, y: 0, width: natural.width, height: natural.height }
    : areaPixels;
  const aspect = ASPECTS[aspectKey].value ?? (natural ? natural.width / natural.height : undefined);
  // What will actually be stored: long edge capped, never upscaled.
  const outScale = area ? Math.min(1, MAX_LONG_EDGE / Math.max(area.width, area.height)) : 1;
  const outW = area ? Math.round(area.width * outScale) : 0;
  const outH = area ? Math.round(area.height * outScale) : 0;
  const warnings = area ? imageWarnings(outW, outH, format) : [];

  const handleConfirm = async () => {
    if (!area) return;
    setBusy(true);
    try {
      await onConfirm(area);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AdminModal label="Crop image" onClose={onCancel}>
      <div className="surface-card rounded-2xl w-full flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between p-4 border-b border-border">
          <h3 className="display-font text-lg font-bold text-chrome">Crop image</h3>
          <button
            type="button"
            onClick={onCancel}
            className="h-8 w-8 inline-flex items-center justify-center rounded border border-border hover:text-neon"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="relative bg-black flex-1 min-h-[320px]" style={{ height: 420 }}>
          <Cropper
            image={src}
            crop={crop}
            zoom={zoom}
            aspect={aspect}
            onCropChange={setCrop}
            onZoomChange={setZoom}
            onCropComplete={onCropComplete}
            onMediaLoaded={(m) => setNatural({ width: m.naturalWidth, height: m.naturalHeight })}
            objectFit="contain"
            restrictPosition={false}
          />
          {keep && (
            <img
              src={src}
              alt=""
              className="absolute inset-0 h-full w-full bg-black object-contain"
            />
          )}
        </div>

        <div className="p-4 border-t border-border space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] uppercase tracking-[0.4em] text-muted-foreground display-font mr-1">
              Ratio
            </span>
            {(squareOnly ? (["square"] as AspectKey[]) : (Object.keys(ASPECTS) as AspectKey[])).map(
              (k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setAspectKey(k)}
                  className={`px-3 py-1.5 rounded text-[11px] font-bold uppercase tracking-wider border transition-colors ${
                    aspectKey === k
                      ? "bg-[oklch(0.58_0.24_25/0.18)] text-neon border-[oklch(0.58_0.24_25/0.5)]"
                      : "border-border text-muted-foreground hover:text-neon hover:border-[var(--neon)]"
                  }`}
                >
                  {ASPECTS[k].label}
                </button>
              ),
            )}
          </div>

          {trimmed && (
            <p className="text-xs text-muted-foreground" data-testid="crop-trim">
              Transparent border removed ({trimmed}).{" "}
              {onKeepBorder && (
                <button type="button" onClick={onKeepBorder} className="underline hover:text-neon">
                  Keep it
                </button>
              )}
            </p>
          )}

          {area && (
            <div className="space-y-1 text-xs">
              <p className="font-mono text-muted-foreground" data-testid="crop-info">
                {outW}×{outH} · ratio {(outW / outH).toFixed(2)}
              </p>
              {warnings.map((w) => (
                <p key={w} className="text-neon-bright" data-testid="crop-warning">
                  ⚠ {w}
                </p>
              ))}
            </div>
          )}

          <div className={`flex items-center gap-3 ${keep ? "hidden" : ""}`}>
            <span className="text-[11px] uppercase tracking-[0.4em] text-muted-foreground display-font">
              Zoom
            </span>
            <input
              type="range"
              min={1}
              max={4}
              step={0.01}
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
              className="flex-1 accent-[var(--neon)]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 rounded-md border border-border hover:border-[var(--neon)] text-sm font-semibold"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              disabled={busy || !area}
              className="inline-flex items-center gap-2 btn-neon px-5 py-2 rounded-md font-semibold text-sm disabled:opacity-60"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
              Use this crop
            </button>
          </div>
        </div>
      </div>
    </AdminModal>
  );
}
