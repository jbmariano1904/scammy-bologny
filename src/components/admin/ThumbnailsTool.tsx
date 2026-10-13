import { useMemo, useState } from "react";
import { Images, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { cardThumb, resolveImage, type Card } from "@/lib/cards";
import { makeThumb } from "@/lib/imageUpload";

const BUCKET = "card-images";
const OBJECT_PREFIX = `/storage/v1/object/public/${BUCKET}/`;

type Progress = { done: number; made: number; skipped: number; errors: string[] };

/**
 * Listing thumbnails (`<name>.w800.webp`) for photos uploaded before the uploader made them.
 * Runs in the browser with the admin session: for each card photo without a thumbnail, encodes
 * one from the original and uploads it next to it. Never touches the original or the card row.
 */
export function ThumbnailsTool({ cards }: { cards: Card[] }) {
  // Only the main photo: it's the one listings and search show. Same URL on two cards = one job.
  const jobs = useMemo(() => {
    const byUrl = new Map<string, string>();
    for (const c of cards) {
      const url = c.image_url;
      if (url && cardThumb(url) !== resolveImage(url) && !byUrl.has(url)) byUrl.set(url, c.title);
    }
    return [...byUrl];
  }, [cards]);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [running, setRunning] = useState(false);

  async function run() {
    setRunning(true);
    const p: Progress = { done: 0, made: 0, skipped: 0, errors: [] };
    setProgress({ ...p });
    for (const [url, title] of jobs) {
      try {
        const thumbUrl = cardThumb(url);
        const head = await fetch(thumbUrl, { method: "HEAD", cache: "no-store" });
        if (head.ok) {
          p.skipped++;
        } else {
          const blob = await makeThumb(url);
          const path = decodeURIComponent(new URL(thumbUrl).pathname.split(OBJECT_PREFIX)[1]);
          const { error } = await supabase.storage.from(BUCKET).upload(path, blob, {
            cacheControl: "31536000",
            contentType: "image/webp",
            upsert: false,
          });
          if (error) throw error;
          p.made++;
        }
      } catch (e: unknown) {
        p.errors.push(`${title}: ${e instanceof Error ? e.message : "failed"}`);
      }
      p.done++;
      setProgress({ ...p, errors: [...p.errors] });
    }
    setRunning(false);
  }

  return (
    <div className="mb-8 rounded-lg border border-border bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="display-font text-[9px] uppercase tracking-[0.3em] text-neon">
            Listing thumbnails
          </p>
          <p className="mt-1.5 max-w-[60ch] text-xs text-muted-foreground">
            Makes the small 800 px WebP the grids and search load, for photos uploaded before
            thumbnails existed. Photos that already have one are skipped; originals stay as they
            are.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void run()}
          disabled={running || jobs.length === 0}
          className="btn-outline-neon inline-flex items-center gap-2 rounded-md px-5 py-2.5 text-sm font-semibold disabled:opacity-60"
        >
          {running ? <Loader2 className="h-4 w-4 animate-spin" /> : <Images className="h-4 w-4" />}
          Generate thumbnails
        </button>
      </div>
      {progress && (
        <div className="mt-4 text-xs">
          <p className="font-mono text-foreground">
            {progress.done}/{jobs.length} · {progress.made} made · {progress.skipped} already had
            one · {progress.errors.length} errors
          </p>
          {progress.errors.length > 0 && (
            <ul className="font-mono mt-2 max-h-40 space-y-1 overflow-auto text-[11px] text-neon-bright">
              {progress.errors.map((err, i) => (
                <li key={i}>{err}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
