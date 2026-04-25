import { useCallback, useRef, useState } from "react";
import { ImagePlus, Loader2, Upload, X, Crop as CropIcon, Check } from "lucide-react";
import Cropper, { type Area } from "react-easy-crop";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { resolveImage } from "@/lib/cards";

const BUCKET = "card-images";
const MAX_BYTES = 8 * 1024 * 1024; // 8 MB

type AspectKey = "card" | "square" | "wide" | "free";

const ASPECTS: Record<AspectKey, { label: string; value: number | undefined }> = {
  card: { label: "Card 3:4", value: 3 / 4 },
  square: { label: "Square 1:1", value: 1 },
  wide: { label: "Wide 16:9", value: 16 / 9 },
  free: { label: "Free", value: undefined },
};

function extFromType(type: string): string {
  if (type === "image/png") return "png";
  if (type === "image/webp") return "webp";
  return "jpg";
}

function randomKey(ext: string): string {
  const date = new Date();
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, "0");
  const rand =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : Math.random().toString(36).slice(2);
  return `${yyyy}/${mm}/${rand}.${ext}`;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

/** Crop the source image to the pixel rect from react-easy-crop and return a JPEG/PNG Blob */
async function cropToBlob(
  src: string,
  area: Area,
  mime: string,
): Promise<Blob> {
  const img = await loadImage(src);
  const canvas = document.createElement("canvas");
  // Cap longest side at 2000px to keep file size reasonable
  const MAX = 2000;
  const scale = Math.min(1, MAX / Math.max(area.width, area.height));
  canvas.width = Math.round(area.width * scale);
  canvas.height = Math.round(area.height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas not supported");
  ctx.drawImage(
    img,
    area.x,
    area.y,
    area.width,
    area.height,
    0,
    0,
    canvas.width,
    canvas.height,
  );
  const outMime = mime === "image/png" ? "image/png" : "image/jpeg";
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Failed to encode image"))),
      outMime,
      0.92,
    );
  });
}

export function ImageUploader({
  value,
  onChange,
}: {
  value: string;
  onChange: (url: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [cropSrc, setCropSrc] = useState<string | null>(null);
  const [cropMime, setCropMime] = useState<string>("image/jpeg");

  const onPick = useCallback(async (file: File) => {
    if (!file.type.startsWith("image/")) {
      toast.error("That file isn't an image.");
      return;
    }
    if (file.size > MAX_BYTES) {
      toast.error("Image is over 8 MB. Please pick a smaller file.");
      return;
    }
    const dataUrl = await readFileAsDataUrl(file);
    setCropMime(file.type);
    setCropSrc(dataUrl);
  }, []);

  const uploadBlob = useCallback(
    async (blob: Blob, mime: string) => {
      setUploading(true);
      try {
        const ext = extFromType(mime);
        const key = randomKey(ext);
        const { error: uploadError } = await supabase.storage
          .from(BUCKET)
          .upload(key, blob, {
            cacheControl: "31536000",
            contentType: mime,
            upsert: false,
          });
        if (uploadError) throw uploadError;
        const { data } = supabase.storage.from(BUCKET).getPublicUrl(key);
        onChange(data.publicUrl);
        toast.success("Image uploaded");
      } catch (e: unknown) {
        const message = e instanceof Error ? e.message : "Upload failed";
        toast.error(message);
      } finally {
        setUploading(false);
      }
    },
    [onChange],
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
                    setCropMime("image/jpeg");
                    setCropSrc(previewUrl);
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
              PNG, JPG, WEBP up to 8 MB · you'll crop it next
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
          src={cropSrc}
          onCancel={() => setCropSrc(null)}
          onConfirm={async (area) => {
            try {
              const blob = await cropToBlob(cropSrc, area, cropMime);
              setCropSrc(null);
              await uploadBlob(blob, cropMime);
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
  onCancel,
  onConfirm,
}: {
  src: string;
  onCancel: () => void;
  onConfirm: (area: Area) => void | Promise<void>;
}) {
  const [aspectKey, setAspectKey] = useState<AspectKey>("card");
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [areaPixels, setAreaPixels] = useState<Area | null>(null);
  const [busy, setBusy] = useState(false);

  const onCropComplete = useCallback((_: Area, pixels: Area) => {
    setAreaPixels(pixels);
  }, []);

  const handleConfirm = async () => {
    if (!areaPixels) return;
    setBusy(true);
    try {
      await onConfirm(areaPixels);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[80] bg-black/90 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="surface-card rounded-2xl w-full max-w-2xl flex flex-col max-h-[90vh]">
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
            aspect={ASPECTS[aspectKey].value}
            onCropChange={setCrop}
            onZoomChange={setZoom}
            onCropComplete={onCropComplete}
            objectFit="contain"
            restrictPosition={false}
          />
        </div>

        <div className="p-4 border-t border-border space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] uppercase tracking-widest text-muted-foreground display-font mr-1">
              Ratio
            </span>
            {(Object.keys(ASPECTS) as AspectKey[]).map((k) => (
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
            ))}
          </div>

          <div className="flex items-center gap-3">
            <span className="text-[11px] uppercase tracking-widest text-muted-foreground display-font">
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
              disabled={busy || !areaPixels}
              className="inline-flex items-center gap-2 btn-neon px-5 py-2 rounded-md font-semibold text-sm disabled:opacity-60"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
              Use this crop
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}