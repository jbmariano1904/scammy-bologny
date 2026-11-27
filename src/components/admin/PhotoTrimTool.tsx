import { useEffect, useRef, useState } from "react";
import {
  Download,
  Loader2,
  RotateCcw,
  Scissors,
  Search,
  Square,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { cardThumb, displayTitle, resolveImage, type Card } from "@/lib/cards";
import { MAX_LONG_EDGE, THUMB_LONG_EDGE } from "@/lib/cardFormats";
import { encodeImage, loadImage, randomBase } from "@/lib/imageUpload";
import { cleanCardImage, type CleanImage } from "@/lib/photoTrim";
import { canHaveModel, generateCardModel } from "@/lib/cardModel";
import { generateWalletImage, refreshSavedPasses } from "@/lib/walletImage";
import { AdminModal } from "@/components/admin/AdminModal";

/**
 * "Trim photo borders" (Pedido 29): the photos already in the bucket with the scanner's
 * transparent margin. Check only reads. Trim re-encodes the opaque part as a NEW file (never over
 * the old one), points the card at it — all its fields in one update — and rebuilds its 3D model
 * and Wallet image straight away. One card at a time; a photo already trimmed has no margin, so
 * stopping and starting again is safe. Old files are never deleted by Trim.
 *
 * Restore puts a report's old URLs back (only on cards still showing the report's new ones), and
 * "Delete replaced originals" removes the report's old files that no card uses any more: the
 * only thing here that deletes, checked against the database right before it does.
 */

const BUCKET = "card-images";
const OBJECT_PREFIX = `/storage/v1/object/public/${BUCKET}/`;
const REPORT_KEY = "scammy:photo-trim-report";
const CHECK_PARALLEL = 4;

export type TrimCard = Pick<
  Card,
  | "id"
  | "title"
  | "category"
  | "image_url"
  | "extra_images"
  | "scan_front_url"
  | "scan_back_url"
  | "card_format"
  | "orientation"
  | "model_url"
  | "wallet_image_url"
>;
const COLUMNS =
  "id,title,category,image_url,extra_images,scan_front_url,scan_back_url,card_format,orientation,model_url,wallet_image_url";

/** Everything that reads or writes data, so the tool can run against fake data in a test. */
export type TrimBackend = {
  cards: () => Promise<TrimCard[]>;
  card: (id: string) => Promise<TrimCard | null>;
  /** Uploads to card-images without overwriting; returns the public URL. */
  upload: (path: string, blob: Blob) => Promise<string>;
  update: (id: string, patch: Partial<TrimCard>) => Promise<void>;
  rebuildModel: (c: TrimCard) => Promise<void>;
  rebuildWallet: (c: TrimCard) => Promise<void>;
  /** Deletes from card-images. */
  remove: (paths: string[]) => Promise<void>;
};

const supabaseTrimBackend: TrimBackend = {
  async cards() {
    const { data, error } = await supabase.from("cards").select(COLUMNS).order("title");
    if (error) throw error;
    return (data ?? []) as unknown as TrimCard[];
  },
  async card(id) {
    const { data, error } = await supabase.from("cards").select(COLUMNS).eq("id", id).maybeSingle();
    if (error) throw error;
    return data as unknown as TrimCard | null;
  },
  async upload(path, blob) {
    const storage = supabase.storage.from(BUCKET);
    const { error } = await storage.upload(path, blob, {
      cacheControl: "31536000",
      contentType: blob.type,
      upsert: false,
    });
    if (error) throw error;
    return storage.getPublicUrl(path).data.publicUrl;
  },
  async update(id, patch) {
    const { error } = await supabase.from("cards").update(patch).eq("id", id);
    if (error) throw error;
  },
  // Only what the card already has: a card without a model or Wallet image has no old one.
  async rebuildModel(c) {
    if (c.model_url && canHaveModel(c)) await generateCardModel(c);
  },
  async rebuildWallet(c) {
    if (!c.wallet_image_url || !c.image_url) return;
    await generateWalletImage(c);
    await refreshSavedPasses(c.id).catch(() => 0);
  },
  async remove(paths) {
    for (let i = 0; i < paths.length; i += 100) {
      const { error } = await supabase.storage.from(BUCKET).remove(paths.slice(i, i + 100));
      if (error) throw error;
    }
  },
};

/** `image_url`, `scan_front_url`, `scan_back_url` or `extra_images[i]`. */
type Slot = { field: string; url: string };
export type Change = { field: string; old: string; new: string };
export type ReportEntry = { cardId: string; title: string; at: string; changes: Change[] };
/** What the clean-up would do to one photo, with zoomed corners before and after. */
type Found = {
  field: string;
  url: string;
  kind: CleanImage["kind"];
  label: string;
  reason?: string;
  from: string;
  to: string;
  thumbs?: { before: [string, string]; after: [string, string] };
};
type CheckRow = { card: TrimCard; photos: Found[]; error?: string };
const FIXES: CleanImage["kind"][] = ["transparent", "cut", "straighten"];
const keyOf = (cardId: string, field: string, url: string) => `${cardId}|${field}|${url}`;

const inBucket = (url: string | null | undefined): url is string =>
  !!url && url.includes(OBJECT_PREFIX);

function slots(c: TrimCard): Slot[] {
  const out: Slot[] = [];
  if (inBucket(c.image_url)) out.push({ field: "image_url", url: c.image_url });
  (c.extra_images ?? []).forEach((url, i) => {
    if (inBucket(url)) out.push({ field: `extra_images[${i}]`, url });
  });
  if (inBucket(c.scan_front_url)) out.push({ field: "scan_front_url", url: c.scan_front_url });
  if (inBucket(c.scan_back_url)) out.push({ field: "scan_back_url", url: c.scan_back_url });
  return out;
}

/** The value now in `field`, to compare with a report. */
function valueAt(c: TrimCard, field: string): string | null {
  const m = /^extra_images\[(\d+)\]$/.exec(field);
  if (m) return c.extra_images?.[Number(m[1])] ?? null;
  return (c[field as "image_url" | "scan_front_url" | "scan_back_url"] as string | null) ?? null;
}

/** One patch for all of a card's changed fields (extra_images goes back as a whole array). */
function patchFor(c: TrimCard, values: { field: string; value: string }[]) {
  const patch: Partial<TrimCard> = {};
  let extras: string[] | null = null;
  for (const { field, value } of values) {
    const m = /^extra_images\[(\d+)\]$/.exec(field);
    if (m) {
      extras ??= [...(c.extra_images ?? [])];
      extras[Number(m[1])] = value;
    } else patch[field as "image_url" | "scan_front_url" | "scan_back_url"] = value;
  }
  if (extras) patch.extra_images = extras;
  return patch;
}

/** The top and left edges of a photo, zoomed 2x on a grey ground (transparency shows). */
function edgeThumbs(src: CanvasImageSource, w: number, h: number): [string, string] {
  const strip = (sx: number, sy: number, sw: number, sh: number) => {
    const c = document.createElement("canvas");
    c.width = sw * 2;
    c.height = sh * 2;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#5a5a5a";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(src, sx, sy, sw, sh, 0, 0, c.width, c.height);
    return c.toDataURL("image/png");
  };
  return [
    strip(0, 0, Math.min(w, 160), Math.min(h, 32)),
    strip(0, 0, Math.min(w, 32), Math.min(h, 160)),
  ];
}

/** Every bucket photo of a card through the clean-up (only reads). */
async function measure(c: TrimCard, withThumbs: boolean) {
  const out: (Found & { img: HTMLImageElement; clean: CleanImage })[] = [];
  for (const s of slots(c)) {
    const img = await loadImage(resolveImage(s.url));
    const clean = cleanCardImage(img);
    const changed = clean.image !== img;
    out.push({
      ...s,
      img,
      clean,
      kind: clean.kind,
      label: clean.label,
      reason: clean.reason,
      from: `${img.naturalWidth}×${img.naturalHeight}`,
      to: `${clean.width}×${clean.height}`,
      thumbs:
        withThumbs && (changed || clean.kind === "rescan")
          ? {
              before: edgeThumbs(img, img.naturalWidth, img.naturalHeight),
              after: edgeThumbs(clean.image, clean.width, clean.height),
            }
          : undefined,
    });
  }
  return out;
}

const pathOf = (url: string) =>
  decodeURIComponent(new URL(url).pathname.split(OBJECT_PREFIX)[1] ?? "");

/** Every photo URL (and its listing thumbnail) some card points at. */
function usedUrls(cards: TrimCard[]) {
  const used = new Set<string>();
  for (const c of cards)
    for (const u of [c.image_url, ...(c.extra_images ?? []), c.scan_front_url, c.scan_back_url])
      if (u) used.add(u).add(cardThumb(u));
  return used;
}

/** The report's old files (each with its .w800.webp) that no card uses: storage paths. */
function unusedOriginals(report: ReportEntry[], cards: TrimCard[]) {
  const used = usedUrls(cards);
  const paths = new Set<string>();
  for (const e of report)
    for (const c of e.changes) {
      if (!inBucket(c.old) || used.has(c.old)) continue;
      paths.add(pathOf(c.old));
      const thumb = cardThumb(c.old);
      if (thumb !== resolveImage(c.old) && !used.has(thumb)) paths.add(pathOf(thumb));
    }
  return [...paths].filter(Boolean);
}

/** A report from a file: entries with the fields Restore needs, or an error. */
function parseReport(text: string): ReportEntry[] {
  const data: unknown = JSON.parse(text);
  const ok =
    Array.isArray(data) &&
    data.every(
      (e) =>
        e &&
        typeof e.cardId === "string" &&
        Array.isArray(e.changes) &&
        e.changes.every(
          (c: Change) =>
            typeof c.field === "string" && typeof c.old === "string" && typeof c.new === "string",
        ),
    );
  if (!ok) throw new Error("That isn't a photo-trim report");
  return data as ReportEntry[];
}

const errorText = (e: unknown) => (e instanceof Error ? e.message : String(e || "failed"));

function readReport(): ReportEntry[] {
  try {
    const raw = localStorage.getItem(REPORT_KEY);
    return raw ? (JSON.parse(raw) as ReportEntry[]) : [];
  } catch {
    return [];
  }
}
function saveReport(entries: ReportEntry[]) {
  try {
    localStorage.setItem(REPORT_KEY, JSON.stringify(entries));
  } catch {
    // full or blocked: the download still has it
  }
}

export function PhotoTrimTool({ backend = supabaseTrimBackend }: { backend?: TrimBackend }) {
  const [checking, setChecking] = useState<{ done: number; total: number } | null>(null);
  const [rows, setRows] = useState<CheckRow[] | null>(null);
  const [run, setRun] = useState<{ done: number; total: number; photos: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [cardErrors, setCardErrors] = useState<Record<string, string>>({});
  const [report, setReport] = useState<ReportEntry[]>([]);
  const stopRef = useRef(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [restored, setRestored] = useState<{ restored: string[]; skipped: string[] } | null>(null);
  const [toDelete, setToDelete] = useState<string[] | null>(null);
  const [deleting, setDeleting] = useState(false);
  /** Photos ticked for Trim: every fix starts ticked, the owner unticks before running. */
  const [picked, setPicked] = useState<Set<string>>(new Set());

  useEffect(() => setReport(readReport()), []);

  const found = rows?.flatMap((r) => r.photos.map((p) => ({ card: r.card, p }))) ?? [];
  const fixable = found.filter(({ p }) => FIXES.includes(p.kind));
  const count = (k: CleanImage["kind"]) => found.filter(({ p }) => p.kind === k).length;
  const pickedCards = [
    ...new Set(
      fixable
        .filter(({ card, p }) => picked.has(keyOf(card.id, p.field, p.url)))
        .map(({ card }) => card.id),
    ),
  ];

  async function check() {
    setBusy(true);
    try {
      const cards = await backend.cards();
      const out: CheckRow[] = new Array(cards.length);
      let done = 0;
      setChecking({ done, total: cards.length });
      let next = 0;
      const worker = async () => {
        while (next < cards.length) {
          const i = next++;
          try {
            const photos = await measure(cards[i], true);
            out[i] = {
              card: cards[i],
              photos: photos
                .filter((ph) => ph.kind !== "none")
                .map(({ img: _img, clean: _clean, ...ph }) => ph),
            };
          } catch (e) {
            out[i] = { card: cards[i], photos: [], error: errorText(e) };
          }
          setChecking({ done: ++done, total: cards.length });
        }
      };
      await Promise.all(Array.from({ length: CHECK_PARALLEL }, worker));
      setRows(out);
      setPicked(
        new Set(
          out.flatMap((r) =>
            r.photos
              .filter((ph) => FIXES.includes(ph.kind))
              .map((ph) => keyOf(r.card.id, ph.field, ph.url)),
          ),
        ),
      );
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setChecking(null);
      setBusy(false);
    }
  }

  /**
   * One card: its ticked photos cleaned again now (a photo changed since the Check isn't
   * ticked any more), new files, one update, then its 3D model and Wallet image.
   */
  async function trimCard(id: string, ticked: Set<string>): Promise<ReportEntry | null> {
    const fresh = await backend.card(id);
    if (!fresh) throw new Error("Card not found");
    const changes: Change[] = [];
    for (const p of await measure(fresh, false)) {
      if (!ticked.has(keyOf(id, p.field, p.url)) || !FIXES.includes(p.kind)) continue;
      const area = { x: 0, y: 0, width: p.clean.width, height: p.clean.height };
      const { blob } = await encodeImage(p.clean.image, area, MAX_LONG_EDGE);
      if (blob.type !== "image/webp") throw new Error("This browser can't encode WebP");
      const base = randomBase();
      const url = await backend.upload(`${base}.webp`, blob);
      // Listing thumbnail, best-effort like the uploader: listings fall back to the original.
      const thumb = await encodeImage(p.clean.image, area, THUMB_LONG_EDGE);
      if (thumb.blob.type === "image/webp")
        await backend.upload(`${base}.w800.webp`, thumb.blob).catch(() => undefined);
      changes.push({ field: p.field, old: p.url, new: url });
    }
    if (!changes.length) return null;
    const patch = patchFor(
      fresh,
      changes.map((c) => ({ field: c.field, value: c.new })),
    );
    await backend.update(id, patch);
    const updated = { ...fresh, ...patch };
    try {
      await backend.rebuildModel(updated);
    } catch (e) {
      // Never a new photo with the old 3D: put the old photos back.
      await backend.update(
        id,
        patchFor(
          updated,
          changes.map((c) => ({ field: c.field, value: c.old })),
        ),
      );
      throw new Error(`3D model failed, photos put back (${errorText(e)})`);
    }
    const entry = { cardId: id, title: fresh.title, at: new Date().toISOString(), changes };
    try {
      await backend.rebuildWallet(updated);
    } catch (e) {
      setCardErrors((m) => ({ ...m, [id]: `Wallet image not rebuilt: ${errorText(e)}` }));
    }
    return entry;
  }

  async function trim() {
    const todo = pickedCards;
    const ticked = new Set(picked);
    stopRef.current = false;
    setBusy(true);
    setCardErrors({});
    let photos = 0;
    let entries = readReport();
    setRun({ done: 0, total: todo.length, photos });
    for (const [i, id] of todo.entries()) {
      if (stopRef.current) break;
      try {
        const entry = await trimCard(id, ticked);
        if (entry) {
          photos += entry.changes.length;
          entries = [...entries, entry];
          saveReport(entries);
          setReport(entries);
        }
      } catch (e) {
        setCardErrors((m) => ({ ...m, [id]: errorText(e) }));
      }
      setRun({ done: i + 1, total: todo.length, photos });
    }
    setBusy(false);
    toast.success(`${photos} photo${photos === 1 ? "" : "s"} trimmed`);
    await check();
  }

  /**
   * Puts the old URLs back, newest entry first, on cards whose fields still hold this entry's
   * new URLs (a card changed by hand since is skipped), and rebuilds their 3D and Wallet.
   */
  async function restore(entries: ReportEntry[]) {
    setBusy(true);
    setCardErrors({});
    const done: string[] = [];
    const skipped: string[] = [];
    for (const e of [...entries].reverse()) {
      try {
        const card = await backend.card(e.cardId);
        if (!card || !e.changes.every((c) => valueAt(card, c.field) === c.new)) {
          skipped.push(e.title);
          continue;
        }
        const patch = patchFor(
          card,
          e.changes.map((c) => ({ field: c.field, value: c.old })),
        );
        await backend.update(card.id, patch);
        const back = { ...card, ...patch };
        await backend.rebuildModel(back);
        await backend.rebuildWallet(back).catch((err) =>
          setCardErrors((m) => ({
            ...m,
            [card.id]: `Wallet image not rebuilt: ${errorText(err)}`,
          })),
        );
        done.push(e.title);
      } catch (err) {
        setCardErrors((m) => ({ ...m, [e.cardId]: errorText(err) }));
      }
    }
    setRestored({ restored: done, skipped });
    setBusy(false);
    toast.success(`${done.length} card${done.length === 1 ? "" : "s"} restored`);
  }

  async function restoreFromFile(file: File) {
    try {
      await restore(parseReport(await file.text()));
    } catch (e) {
      toast.error(errorText(e));
    }
  }

  async function askDelete() {
    setBusy(true);
    try {
      setToDelete(unusedOriginals(report, await backend.cards()));
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  async function confirmDelete() {
    if (!toDelete) return;
    setDeleting(true);
    try {
      // Checked again against the database right now: only what is still unused goes.
      const still = new Set(unusedOriginals(report, await backend.cards()));
      const paths = toDelete.filter((p) => still.has(p));
      await backend.remove(paths);
      toast.success(`${paths.length} file${paths.length === 1 ? "" : "s"} deleted`);
      setToDelete(null);
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setDeleting(false);
    }
  }

  function download() {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(report, null, 2)], { type: "application/json" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = `photo-trim-report-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const btn =
    "inline-flex items-center gap-2 rounded-md border border-border px-3 py-2 text-xs hover:border-[var(--neon)] hover:text-neon disabled:opacity-50";
  const titleOf = (id: string) =>
    rows?.find((r) => r.card.id === id)?.card.title ?? report.find((e) => e.cardId === id)?.title;

  return (
    <div className="mt-6 border-t border-border pt-5" data-testid="photo-trim-tool">
      <p className="display-font text-[10px] uppercase tracking-[0.4em] text-neon">
        Trim photo borders
      </p>
      <p className="mt-1.5 max-w-[62ch] text-xs text-muted-foreground">
        Finds the photos with something of the scanner left in them: the transparent margin, its
        dark-grey bed when the card lay crooked (straightened, up to 3°), or a thin shadow along an
        edge. Untick what you&apos;d rather keep; Trim replaces each ticked photo with a new file of
        just the card and rebuilds that card&apos;s 3D model and Wallet image. Old files stay in
        storage. &quot;Rescan&quot; photos are left as they are.
      </p>

      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={() => void check()} disabled={busy} className={btn}>
          {checking ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Search className="h-3.5 w-3.5" />
          )}
          {checking ? `Checking… ${checking.done} / ${checking.total}` : "Check"}
        </button>
        <button
          type="button"
          onClick={() => void trim()}
          disabled={busy || pickedCards.length === 0}
          className={btn}
        >
          <Scissors className="h-3.5 w-3.5" />
          {pickedCards.length
            ? `Trim (${picked.size} photos · ${pickedCards.length} cards)`
            : "Trim"}
        </button>
        {run && run.done < run.total && busy && (
          <button type="button" onClick={() => (stopRef.current = true)} className={btn}>
            <Square className="h-3.5 w-3.5" /> Stop after this card
          </button>
        )}
        <button type="button" onClick={download} disabled={report.length === 0} className={btn}>
          <Download className="h-3.5 w-3.5" /> Download report (JSON)
        </button>
        <button
          type="button"
          onClick={() => void restore(report)}
          disabled={busy || report.length === 0}
          className={btn}
        >
          <RotateCcw className="h-3.5 w-3.5" /> Restore from report
        </button>
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={busy}
          className={btn}
        >
          <Upload className="h-3.5 w-3.5" /> Restore from a JSON file
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          data-testid="restore-file"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void restoreFromFile(file);
            e.target.value = "";
          }}
        />
        <button
          type="button"
          onClick={() => void askDelete()}
          disabled={busy || report.length === 0}
          className={btn}
        >
          <Trash2 className="h-3.5 w-3.5" /> Delete replaced originals
        </button>
      </div>

      {restored && (
        <p
          className="mt-3 font-mono text-[11px] text-muted-foreground"
          data-testid="restore-result"
        >
          Restored {restored.restored.length}
          {restored.skipped.length > 0 && ` · skipped ${restored.skipped.length} (changed since): `}
          {restored.skipped.map((t) => displayTitle(t)).join(", ")}
        </p>
      )}

      {toDelete && (
        <AdminModal
          label="Delete replaced originals"
          onClose={() => !deleting && setToDelete(null)}
        >
          <div className="admin-panel p-6">
            <h2 className="display-font text-xl font-extrabold uppercase tracking-[-0.03em]">
              {toDelete.length
                ? `Delete ${toDelete.length} file${toDelete.length === 1 ? "" : "s"}?`
                : "Nothing to delete"}
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {toDelete.length
                ? "The report's old photos and their thumbnails that no card uses any more, checked against the database again before deleting. Once gone, Restore can't bring these back. This can't be undone."
                : "Every old photo in the report is still used by a card."}
            </p>
            <div className="mt-5 flex gap-3">
              {toDelete.length > 0 && (
                <button
                  type="button"
                  className="admin-btn"
                  disabled={deleting}
                  onClick={() => void confirmDelete()}
                >
                  {deleting && <Loader2 className="h-4 w-4 animate-spin" />}
                  Delete
                </button>
              )}
              <button
                type="button"
                className="admin-btn-ghost"
                disabled={deleting}
                onClick={() => setToDelete(null)}
              >
                {toDelete.length ? "Cancel" : "Close"}
              </button>
            </div>
          </div>
        </AdminModal>
      )}

      {run && (
        <div className="mt-3 max-w-sm">
          <p className="font-mono text-[11px] text-muted-foreground" data-testid="trim-progress">
            {run.done} / {run.total} cards · {run.photos} photos
          </p>
          <div
            className="mt-1 h-1.5 overflow-hidden rounded-full bg-border"
            role="progressbar"
            aria-label="Trimming photos"
            aria-valuemin={0}
            aria-valuemax={run.total}
            aria-valuenow={run.done}
          >
            <div
              className="h-full bg-[var(--neon)] transition-[width] duration-300 ease-[cubic-bezier(0.4,0,0.2,1)]"
              style={{ width: `${run.total ? (run.done / run.total) * 100 : 100}%` }}
            />
          </div>
        </div>
      )}

      {Object.keys(cardErrors).length > 0 && (
        <ul className="mt-3 space-y-1 font-mono text-[11px] text-neon">
          {Object.entries(cardErrors).map(([id, msg]) => (
            <li key={id}>
              {displayTitle(titleOf(id) ?? id)}: {msg}
            </li>
          ))}
        </ul>
      )}

      {rows && (
        <div className="mt-4">
          <p className="font-mono text-xs text-foreground" data-testid="check-summary">
            {count("straighten")} to straighten · {count("cut")} shadow to cut ·{" "}
            {count("transparent")} transparent border · {count("rescan")} rescan
            {rows.some((r) => r.error) && ` · ${rows.filter((r) => r.error).length} unreadable`}
          </p>
          {fixable.length > 0 && (
            <div className="mt-2 flex gap-2 text-[11px]">
              <button
                type="button"
                className={btn}
                onClick={() =>
                  setPicked(new Set(fixable.map(({ card, p }) => keyOf(card.id, p.field, p.url))))
                }
              >
                Tick all
              </button>
              <button type="button" className={btn} onClick={() => setPicked(new Set())}>
                Untick all
              </button>
            </div>
          )}
          {(found.length > 0 || rows.some((r) => r.error)) && (
            <div className="mt-2 max-h-[32rem] overflow-auto rounded-md border border-border">
              <table className="w-full min-w-[680px] text-left text-[11px]">
                <thead className="sticky top-0 z-10 bg-card text-muted-foreground">
                  <tr>
                    <th className="p-2 font-normal">Trim</th>
                    <th className="p-2 font-normal">Card · field</th>
                    <th className="p-2 font-normal">What</th>
                    <th className="p-2 font-normal">Top and left, before</th>
                    <th className="p-2 font-normal">After</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.flatMap((r) => [
                    ...r.photos.map((p) => {
                      const key = keyOf(r.card.id, p.field, p.url);
                      const fix = FIXES.includes(p.kind);
                      return (
                        <tr
                          key={key}
                          className="border-t border-border align-top"
                          data-kind={p.kind}
                        >
                          <td className="p-2">
                            {fix ? (
                              <input
                                type="checkbox"
                                aria-label={`Trim ${displayTitle(r.card.title)} ${p.field}`}
                                checked={picked.has(key)}
                                onChange={(e) =>
                                  setPicked((old) => {
                                    const next = new Set(old);
                                    if (e.target.checked) next.add(key);
                                    else next.delete(key);
                                    return next;
                                  })
                                }
                                className="accent-[var(--neon)]"
                              />
                            ) : (
                              <span className="font-mono text-neon">rescan</span>
                            )}
                          </td>
                          <td className="p-2">
                            {displayTitle(r.card.title)}
                            <br />
                            <span className="font-mono text-muted-foreground">{p.field}</span>
                          </td>
                          <td className="p-2 font-mono">
                            {fix ? p.label : <span className="text-neon">{p.reason}</span>}
                            <br />
                            <span className="text-muted-foreground">
                              {p.from} → {p.to}
                            </span>
                          </td>
                          {(["before", "after"] as const).map((when) => (
                            <td key={when} className="p-2">
                              {p.thumbs && (
                                <div className="flex items-start gap-1">
                                  <img
                                    src={p.thumbs[when][0]}
                                    alt=""
                                    className="h-8 w-40 rounded-sm"
                                  />
                                  <img
                                    src={p.thumbs[when][1]}
                                    alt=""
                                    className="h-40 w-8 rounded-sm"
                                  />
                                </div>
                              )}
                            </td>
                          ))}
                        </tr>
                      );
                    }),
                    ...(r.error
                      ? [
                          <tr key={r.card.id + "err"} className="border-t border-border text-neon">
                            <td className="p-2" />
                            <td className="p-2">{displayTitle(r.card.title)}</td>
                            <td className="p-2 font-mono" colSpan={3}>
                              {r.error}
                            </td>
                          </tr>,
                        ]
                      : []),
                  ])}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {report.length > 0 && (
        <div className="mt-4">
          <p className="font-mono text-xs text-foreground" data-testid="report-summary">
            Report: {report.length} card updates ·{" "}
            {report.reduce((n, e) => n + e.changes.length, 0)} photos (saved in this browser)
          </p>
          <div className="mt-2 max-h-64 overflow-auto rounded-md border border-border">
            <table className="w-full table-fixed text-left text-[11px]">
              <thead className="sticky top-0 bg-card text-muted-foreground">
                <tr>
                  <th className="w-1/4 p-2 font-normal">Card</th>
                  <th className="w-1/6 p-2 font-normal">Field</th>
                  <th className="p-2 font-normal">Old → new</th>
                </tr>
              </thead>
              <tbody>
                {report.flatMap((e) =>
                  e.changes.map((c) => (
                    <tr
                      key={e.at + e.cardId + c.field}
                      className="border-t border-border align-top"
                    >
                      <td className="p-2">{displayTitle(e.title)}</td>
                      <td className="p-2 font-mono">{c.field}</td>
                      <td className="break-all p-2 font-mono text-muted-foreground">
                        {c.old}
                        <br />→ <span className="text-foreground">{c.new}</span>
                      </td>
                    </tr>
                  )),
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
