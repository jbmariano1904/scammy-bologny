import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import {
  addPurchase,
  buyerProblem,
  cardPurchasesQueryOptions,
  type Purchase,
} from "@/lib/purchases";
import {
  deleteExpiredVideos,
  expiredVideosQueryOptions,
  formatBytes,
  packingUsageQueryOptions,
  removePackingVideo,
  uploadPackingVideo,
  videoProblem,
} from "@/lib/packingVideos";

/**
 * In the card editor: the buyers tied to this card (one per certificate) and a way to tie one
 * to a card that's already sold. Shown only for cards that exist.
 */
export function CardPurchases({ cardId, soldAt }: { cardId: string; soldAt: string | null }) {
  const qc = useQueryClient();
  const { data: purchases = [], isLoading } = useQuery(cardPurchasesQueryOptions(cardId));
  const { data: usage = [] } = useQuery(packingUsageQueryOptions());
  const sizeOf = new Map(usage.map((u) => [u.path, u.bytes]));
  const total = usage.reduce((n, u) => n + u.bytes, 0);
  const [email, setEmail] = useState("");
  const [price, setPrice] = useState("");
  const [saving, setSaving] = useState(false);

  const add = async () => {
    const problem = buyerProblem(email, price) ?? (email.trim() ? null : "Add the buyer's email.");
    if (problem) {
      toast.error(problem);
      return;
    }
    setSaving(true);
    try {
      await addPurchase({ cardId, email, price, purchasedAt: soldAt ?? undefined });
      await qc.invalidateQueries({ queryKey: ["purchases"] });
      setEmail("");
      setPrice("");
      toast.success("Buyer added");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't add the buyer.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-3 border-t border-border pt-4">
      <div>
        <span className="block text-xs uppercase tracking-[0.4em] text-muted-foreground display-font mb-1.5">
          Buyer &amp; certificate
        </span>
        <span className="block text-[11px] text-muted-foreground">
          Only you and the buyer see these. The buyer gets the card in their account once they sign
          up with this email and confirm it.
        </span>
        <span className="mt-1 block font-mono text-[11px] text-muted-foreground">
          Packing videos stored: {usage.length} · {formatBytes(total)} in total
        </span>
        <ExpiredVideos />
        <span className="mt-1 block text-[11px] text-neon">
          Film without the shipping label in view.
        </span>
      </div>
      {isLoading ? (
        <Loader2 className="h-4 w-4 animate-spin text-neon" />
      ) : (
        purchases.length > 0 && (
          <ul className="space-y-1 text-sm">
            {purchases.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="font-mono text-neon">{p.cert_code}</span>
                <span className="break-all">{p.buyer_email}</span>
                {p.price_paid != null && <span className="font-mono">€{p.price_paid}</span>}
                <span className="font-mono text-[11px] text-muted-foreground">
                  {new Date(p.purchased_at).toLocaleDateString("en-GB")} ·{" "}
                  {p.user_id ? "in their account" : "no account yet"}
                </span>
                <PackingVideoField
                  purchase={p}
                  size={p.packing_video_path ? sizeOf.get(p.packing_video_path) : undefined}
                />
              </li>
            ))}
          </ul>
        )
      )}
      <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_120px_auto]">
        <input
          type="email"
          aria-label="Buyer email"
          placeholder="buyer@email.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="admin-input"
          autoComplete="off"
        />
        <input
          inputMode="decimal"
          aria-label="Price paid"
          placeholder="€ paid (optional)"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          className="admin-input font-mono"
        />
        <button type="button" className="admin-btn" disabled={saving} onClick={add}>
          {saving && <Loader2 className="h-4 w-4 animate-spin" />}
          Add buyer
        </button>
      </div>
    </div>
  );
}

/** One purchase's packing video: upload (MP4/MOV, 30 MB), replace, remove, and its size. */
function PackingVideoField({ purchase, size }: { purchase: Purchase; size?: number }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const refresh = () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: ["purchases"] }),
      qc.invalidateQueries({ queryKey: ["packing-usage"] }),
    ]);
  const pick = async (file: File | undefined) => {
    if (!file) return;
    const problem = videoProblem(file);
    if (problem) {
      toast.error(problem);
      return;
    }
    setBusy(true);
    try {
      await uploadPackingVideo(purchase.id, file, purchase.packing_video_path);
      await refresh();
      toast.success("Packing video saved");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't upload the video.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <span className="flex w-full flex-wrap items-center gap-2 pl-0 text-[11px] text-muted-foreground">
      <span className="font-mono">
        Packing video:{" "}
        {purchase.packing_video_path ? (size != null ? formatBytes(size) : "saved") : "none"}
      </span>
      <label className="cursor-pointer rounded border border-border px-2 py-0.5 hover:border-[var(--neon)] hover:text-neon">
        {busy ? "Uploading…" : purchase.packing_video_path ? "Replace" : "Upload MP4/MOV"}
        <input
          type="file"
          accept="video/mp4,video/quicktime,.mp4,.mov"
          className="sr-only"
          disabled={busy}
          onChange={(e) => {
            pick(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </label>
      {purchase.packing_video_path && (
        <button
          type="button"
          disabled={busy}
          className="rounded border border-border px-2 py-0.5 hover:border-destructive hover:text-destructive"
          onClick={async () => {
            setBusy(true);
            try {
              await removePackingVideo(purchase.id, purchase.packing_video_path!);
              await refresh();
              toast.success("Packing video removed");
            } catch (e) {
              toast.error(e instanceof Error ? e.message : "Couldn't remove it.");
            } finally {
              setBusy(false);
            }
          }}
        >
          Remove
        </button>
      )}
    </span>
  );
}

/** Videos are kept 12 months after the sale: how many are past that, and a way to delete them. */
function ExpiredVideos() {
  const qc = useQueryClient();
  const { data: expired = [] } = useQuery(expiredVideosQueryOptions());
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const n = expired.length;
  const label = `${n} video${n === 1 ? "" : "s"}`;

  return (
    <span className="mt-1 flex flex-wrap items-center gap-2 font-mono text-[11px] text-muted-foreground">
      {n === 0 ? (
        "None older than 12 months"
      ) : confirming ? (
        <>
          <span className="text-foreground">
            Delete {label} for good? Purchases and certificates stay.
          </span>
          <button
            type="button"
            disabled={busy}
            className="rounded border border-destructive px-2 py-0.5 text-destructive"
            onClick={async () => {
              setBusy(true);
              try {
                await deleteExpiredVideos(expired);
                await qc.invalidateQueries({ queryKey: ["packing-usage"] });
                await qc.invalidateQueries({ queryKey: ["purchases"] });
                toast.success(`${label} deleted`);
                setConfirming(false);
              } catch (e) {
                toast.error(e instanceof Error ? e.message : "Couldn't delete them.");
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy ? "Deleting…" : "Yes, delete"}
          </button>
          <button
            type="button"
            disabled={busy}
            className="rounded border border-border px-2 py-0.5"
            onClick={() => setConfirming(false)}
          >
            Cancel
          </button>
        </>
      ) : (
        <>
          <span className="text-neon">{label} older than 12 months</span>
          <button
            type="button"
            className="rounded border border-border px-2 py-0.5 hover:border-destructive hover:text-destructive"
            onClick={() => setConfirming(true)}
          >
            Delete them
          </button>
        </>
      )}
    </span>
  );
}
