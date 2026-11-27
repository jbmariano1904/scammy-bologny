import { useEffect, useRef, useState } from "react";
import { Download, Loader2, Scissors, Search, Square } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { cardThumb, displayTitle, resolveImage, type Card } from "@/lib/cards";
import { MAX_LONG_EDGE, THUMB_LONG_EDGE } from "@/lib/cardFormats";
import { encodeImage, loadImage, randomBase } from "@/lib/imageUpload";
import { opaqueArea } from "@/lib/photoTrim";
import { canHaveModel, generateCardModel } from "@/lib/cardModel";
import { generateWalletImage, refreshSavedPasses } from "@/lib/walletImage";

/**
 * "Trim photo borders" (Pedido 29): the photos already in the bucket with the scanner's
 * transparent margin. Check only reads. Trim re-encodes the opaque part as a NEW file (never over
 * the old one), points the card at it — all its fields in one update — and rebuilds its 3D model
 * and Wallet image straight away. One card at a time; a photo already trimmed has no margin, so
 * stopping and starting again is safe. Old files are never deleted here.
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
};

/** `image_url`, `scan_front_url`, `scan_back_url` or `extra_images[i]`. */
type Slot = { field: string; url: string };
export type Change = { field: string; old: string; new: string };
export type ReportEntry = { cardId: string; title: string; at: string; changes: Change[] };
type Found = { field: string; url: string; from: string; to: string };
type CheckRow = { card: TrimCard; photos: Found[]; error?: string };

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

/** The card's photos that still have a transparent margin, with their box. */
async function measure(c: TrimCard) {
  const out: (Found & {
    img: HTMLImageElement;
    box: NonNullable<ReturnType<typeof opaqueArea>>;
  })[] = [];
  for (const s of slots(c)) {
    const img = await loadImage(resolveImage(s.url));
    const box = opaqueArea(img, () => undefined);
    if (!box) continue;
    out.push({
      ...s,
      img,
      box,
      from: `${img.naturalWidth}×${img.naturalHeight}`,
      to: `${box.width}×${box.height}`,
    });
  }
  return out;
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

  useEffect(() => setReport(readReport()), []);

  const withMargin = rows?.filter((r) => r.photos.length) ?? [];
  const photoCount = withMargin.reduce((n, r) => n + r.photos.length, 0);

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
            const photos = await measure(cards[i]);
            out[i] = {
              card: cards[i],
              photos: photos.map(({ field, url, from, to }) => ({ field, url, from, to })),
            };
          } catch (e) {
            out[i] = { card: cards[i], photos: [], error: errorText(e) };
          }
          setChecking({ done: ++done, total: cards.length });
        }
      };
      await Promise.all(Array.from({ length: CHECK_PARALLEL }, worker));
      setRows(out);
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setChecking(null);
      setBusy(false);
    }
  }

  /** One card: new files, one update, then its 3D model and Wallet image. */
  async function trimCard(id: string): Promise<ReportEntry | null> {
    const fresh = await backend.card(id);
    if (!fresh) throw new Error("Card not found");
    const changes: Change[] = [];
    for (const p of await measure(fresh)) {
      const { blob } = await encodeImage(p.img, p.box, MAX_LONG_EDGE);
      if (blob.type !== "image/webp") throw new Error("This browser can't encode WebP");
      const base = randomBase();
      const url = await backend.upload(`${base}.webp`, blob);
      // Listing thumbnail, best-effort like the uploader: listings fall back to the original.
      const thumb = await encodeImage(p.img, p.box, THUMB_LONG_EDGE);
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
    const todo = withMargin.map((r) => r.card.id);
    stopRef.current = false;
    setBusy(true);
    setCardErrors({});
    let photos = 0;
    let entries = readReport();
    setRun({ done: 0, total: todo.length, photos });
    for (const [i, id] of todo.entries()) {
      if (stopRef.current) break;
      try {
        const entry = await trimCard(id);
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
        Finds the photos with the scanner&apos;s transparent margin (the black frame) and replaces
        each with a new file of just the card, then rebuilds that card&apos;s 3D model and Wallet
        image. Old files stay in storage.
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
          disabled={busy || withMargin.length === 0}
          className={btn}
        >
          <Scissors className="h-3.5 w-3.5" />
          {withMargin.length ? `Trim (${withMargin.length} cards)` : "Trim"}
        </button>
        {run && run.done < run.total && busy && (
          <button type="button" onClick={() => (stopRef.current = true)} className={btn}>
            <Square className="h-3.5 w-3.5" /> Stop after this card
          </button>
        )}
        <button type="button" onClick={download} disabled={report.length === 0} className={btn}>
          <Download className="h-3.5 w-3.5" /> Download report (JSON)
        </button>
      </div>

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
            {withMargin.length} cards · {photoCount} photos with a border
            {rows.some((r) => r.error) && ` · ${rows.filter((r) => r.error).length} unreadable`}
          </p>
          {(withMargin.length > 0 || rows.some((r) => r.error)) && (
            <div className="mt-2 max-h-80 overflow-auto rounded-md border border-border">
              <table className="w-full text-left text-[11px]">
                <thead className="sticky top-0 bg-card text-muted-foreground">
                  <tr>
                    <th className="p-2 font-normal">Photo</th>
                    <th className="p-2 font-normal">Card</th>
                    <th className="p-2 font-normal">Field</th>
                    <th className="p-2 font-normal">Size</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.flatMap((r) => [
                    ...r.photos.map((p) => (
                      <tr key={r.card.id + p.field} className="border-t border-border">
                        <td className="p-2">
                          <img
                            src={cardThumb(p.url)}
                            onError={(e) => {
                              if (e.currentTarget.src !== p.url) e.currentTarget.src = p.url;
                            }}
                            alt=""
                            loading="lazy"
                            className="h-10 w-8 rounded-sm object-cover"
                          />
                        </td>
                        <td className="p-2">{displayTitle(r.card.title)}</td>
                        <td className="p-2 font-mono">{p.field}</td>
                        <td className="p-2 font-mono">
                          {p.from} → {p.to}
                        </td>
                      </tr>
                    )),
                    ...(r.error
                      ? [
                          <tr key={r.card.id + "err"} className="border-t border-border text-neon">
                            <td className="p-2" />
                            <td className="p-2">{displayTitle(r.card.title)}</td>
                            <td className="p-2 font-mono" colSpan={2}>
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
