import { useState } from "react";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { RetentionNotice } from "./PhotoRetention";
import { plural } from "@/lib/communityRetention";
import {
  adminCollectionQueryOptions,
  adminDeleteCollectionCard,
  approveCollectionCard,
  deleteOrphanPhotos,
  orphanPhotosQueryOptions,
  deleteRejectedPhotos,
  dueRejectedPhotos,
  rejectCollectionCard,
  type AdminCollectionCard,
  type CollectionStatus,
} from "@/lib/collection";

const FILTERS: CollectionStatus[] = ["pending", "approved", "rejected"];

/**
 * "Collections": cards from customers' own collections waiting to go on their public vault.
 * Approving copies the photos to public storage; rejecting can carry a note the owner sees.
 * Private cards (vault private) never show here.
 */
export function CollectionsPanel() {
  const qc = useQueryClient();
  const { data: all } = useSuspenseQuery(adminCollectionQueryOptions());
  const [filter, setFilter] = useState<CollectionStatus>("pending");
  const shown = all.filter((c) => c.status === filter);
  const due = dueRejectedPhotos(all);
  const photoCount = due.reduce((n, c) => n + 1 + (c.back_path ? 1 : 0), 0);
  const { data: orphans = [] } = useQuery(orphanPhotosQueryOptions());

  return (
    <div>
      <RetentionNotice
        count={orphans.length}
        label={`${plural(orphans.length, "photo")} left from rejected cards`}
        rule="their removal failed when the card was rejected"
        confirm={`Delete ${plural(orphans.length, "photo")} for good?`}
        onDelete={async () => {
          try {
            await deleteOrphanPhotos(orphans);
          } finally {
            await qc.invalidateQueries({ queryKey: ["collection"] });
          }
        }}
      />
      <RetentionNotice
        count={photoCount}
        label={`${plural(photoCount, "photo")} of rejected cards past 3 months`}
        rule="the cards stay, without their photos"
        confirm={`Delete ${plural(photoCount, "photo")} for good?`}
        onDelete={async () => {
          await deleteRejectedPhotos(due);
          await qc.invalidateQueries({ queryKey: ["collection"] });
        }}
      />
      <div className="mb-6 mt-3 flex flex-wrap gap-2" role="group" aria-label="Card status">
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            aria-pressed={filter === f}
            onClick={() => setFilter(f)}
            className={`rounded-full border px-3 py-1.5 text-xs capitalize transition-colors ${
              filter === f
                ? "border-[#ff2d1a] bg-[rgba(255,45,26,0.12)] text-white"
                : "border-border text-muted-foreground hover:border-[var(--neon)] hover:text-neon"
            }`}
          >
            {f} <span className="font-mono">({all.filter((c) => c.status === f).length})</span>
          </button>
        ))}
      </div>
      {shown.length === 0 ? (
        <p className="py-16 text-center text-sm text-muted-foreground">Nothing {filter}.</p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((c) => (
            <CollectionReviewRow key={c.id} c={c} />
          ))}
        </ul>
      )}
    </div>
  );
}

function CollectionReviewRow({ c }: { c: AdminCollectionCard }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [note, setNote] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const small = "rounded border border-border px-3 py-1.5 text-xs";

  const run = async (what: () => Promise<void>, done: string) => {
    setBusy(true);
    try {
      await what();
      toast.success(done);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      // Even on an error the card may be gone (a rejection whose photo removal failed).
      await qc.invalidateQueries({ queryKey: ["collection"] });
      setBusy(false);
    }
  };

  return (
    <li className="surface-glass flex flex-col gap-3 rounded-lg p-4">
      <div className="grid grid-cols-2 gap-2">
        {[c.frontUrl, c.backUrl].map((u, i) => (
          <div
            key={i}
            className="flex aspect-[5/7] items-center justify-center overflow-hidden rounded border border-border bg-black"
          >
            {u ? (
              <a href={u} target="_blank" rel="noreferrer" className="block h-full w-full">
                <img src={u} alt={i ? "Back" : "Front"} className="h-full w-full object-cover" />
              </a>
            ) : (
              <span className="font-mono text-[10px] text-muted-foreground">
                {c.photos_deleted_at ? "photo deleted" : i ? "no back" : "…"}
              </span>
            )}
          </div>
        ))}
      </div>
      <div className="min-w-0">
        <p className="font-semibold break-words">{c.name}</p>
        <p className="font-mono text-[11px] text-muted-foreground break-words">
          {[c.card_number, c.collection].filter(Boolean).join(" · ") || "—"}
        </p>
        <p className="mt-1 text-xs text-muted-foreground break-all">
          by {c.handle ? `@${c.handle}` : "a collector without a card"}
        </p>
        {c.status === "rejected" && c.review_note && (
          <p className="mt-1 text-xs text-neon">Note: {c.review_note}</p>
        )}
      </div>
      {rejecting ? (
        <div className="flex flex-col gap-2">
          <p className="text-xs text-neon">
            Rejecting deletes this card and its photos from the customer&apos;s vault. They&apos;ll
            see your note.
          </p>
          <input
            aria-label="Note for the owner (optional)"
            placeholder="Note for the owner (optional)"
            maxLength={200}
            className="admin-input"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              className="rounded border border-destructive px-3 py-1.5 text-xs text-destructive"
              onClick={() =>
                run(
                  () => rejectCollectionCard(c, note),
                  "Rejected — the card and its photos are gone",
                )
              }
            >
              Reject
            </button>
            <button type="button" className={small} onClick={() => setRejecting(false)}>
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-auto flex flex-wrap items-center gap-2">
          {c.status === "pending" && (
            <button
              type="button"
              className="admin-btn"
              disabled={busy || !c.frontUrl}
              onClick={() =>
                run(() => approveCollectionCard(c), "Approved — it's on their public vault")
              }
            >
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              Approve
            </button>
          )}
          {c.status === "pending" && (
            <button
              type="button"
              disabled={busy}
              className={`${small} hover:border-destructive hover:text-destructive`}
              onClick={() => setRejecting(true)}
            >
              Reject
            </button>
          )}
          {confirmDelete ? (
            <span className="flex flex-wrap items-center gap-2 text-xs">
              Delete it and its photos?
              <button
                type="button"
                disabled={busy}
                className="rounded border border-destructive px-3 py-1.5 text-destructive"
                onClick={() => run(() => adminDeleteCollectionCard(c), "Deleted")}
              >
                Yes, delete
              </button>
              <button type="button" className={small} onClick={() => setConfirmDelete(false)}>
                Cancel
              </button>
            </span>
          ) : (
            <button
              type="button"
              className="ml-auto text-xs text-muted-foreground hover:text-destructive"
              onClick={() => setConfirmDelete(true)}
            >
              Delete
            </button>
          )}
        </div>
      )}
    </li>
  );
}
