import { useCallback, useRef, useState } from "react";
import { ImagePlus, Loader2, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { resolveImage } from "@/lib/cards";

const BUCKET = "card-images";
const MAX_BYTES = 8 * 1024 * 1024; // 8 MB

function extFromFile(file: File): string {
  const fromName = file.name.split(".").pop()?.toLowerCase();
  if (fromName && /^[a-z0-9]+$/.test(fromName)) return fromName;
  if (file.type === "image/jpeg") return "jpg";
  if (file.type === "image/png") return "png";
  if (file.type === "image/webp") return "webp";
  if (file.type === "image/avif") return "avif";
  if (file.type === "image/gif") return "gif";
  return "bin";
}

function randomKey(file: File): string {
  const date = new Date();
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, "0");
  const rand =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : Math.random().toString(36).slice(2);
  return `${yyyy}/${mm}/${rand}.${extFromFile(file)}`;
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

  const upload = useCallback(
    async (file: File) => {
      if (!file.type.startsWith("image/")) {
        toast.error("That file isn't an image.");
        return;
      }
      if (file.size > MAX_BYTES) {
        toast.error("Image is over 8 MB. Please pick a smaller file.");
        return;
      }
      setUploading(true);
      try {
        const key = randomKey(file);
        const { error: uploadError } = await supabase.storage
          .from(BUCKET)
          .upload(key, file, {
            cacheControl: "31536000",
            contentType: file.type || undefined,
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
      if (file) void upload(file);
    },
    [upload],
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
              PNG, JPG, WEBP up to 8 MB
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
            if (file) void upload(file);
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
    </div>
  );
}
