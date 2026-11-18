import { useState } from "react";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { signedSellPhotoUrls } from "@/lib/sellPhotos";
import {
  deletePullPhotos,
  deletePullRecords,
  duePullPhotos,
  duePullRecords,
  plural,
} from "@/lib/communityRetention";
import { RetentionNotice } from "./PhotoRetention";
import {
  PULL_MAX_PER_WEEK,
  approvePull,
  deletePull,
  hidePull,
  pullEntriesAdminQueryOptions,
  pullTotalsQueryOptions,
  pullWeekQueryOptions,
  type PullEntryAdmin,
  type PullStatus,
} from "@/lib/pull";

const FILTERS: PullStatus[] = ["pending", "approved", "rejected"];

/**
 * "Pull of the week": approve up to 8 entries a week (approving puts them in this week's vote),
 * reject, or delete. Only approved entries ever appear in public.
 */
export function PullPanel() {
  const { data: all } = useSuspenseQuery(pullEntriesAdminQueryOptions());
  const { data: thisWeek = [] } = useQuery(pullWeekQueryOptions());
  const { data: totals } = useQuery(pullTotalsQueryOptions());
  const [filter, setFilter] = useState<PullStatus>("pending");
  const shown = all.filter((e) => e.status === filter);
  const inVote = new Set(thisWeek.map((e) => e.id));
  const full = thisWeek.length >= PULL_MAX_PER_WEEK;
  const qc = useQueryClient();
  const due = duePullPhotos(all);
  const photoCount = due.reduce((n, e) => n + (e.photo ? 1 : 0) + (e.public_photo ? 1 : 0), 0);
  const old = duePullRecords(all);
  const refresh = () => qc.invalidateQueries({ queryKey: ["pull"] });

  return (
    <div>
      <RetentionNotice
        count={photoCount}
        label={`${plural(photoCount, "photo")} past 3 months`}
        rule="not approved: 3 months after sending · approved: 3 months after their vote week"
        confirm={`Delete ${plural(photoCount, "photo")} for good? The entries stay, without them.`}
        onDelete={async () => {
          await deletePullPhotos(due);
          await refresh();
        }}
      />
      <RetentionNotice
        count={old.length}
        label={`${plural(old.length, "entry")} past 12 months`}
        rule="12 months after the end of their vote week"
        confirm={`Delete ${plural(old.length, "entry")} for good — name, card, photos and votes?`}
        onDelete={async () => {
          await deletePullRecords(old);
          await refresh();
        }}
      />
      <div className="mb-3" />
      <p className="mb-4 font-mono text-xs text-muted-foreground">
        This week&apos;s vote: {thisWeek.length}/{PULL_MAX_PER_WEEK} approved · closes Sunday at
        23:59, Lisbon time. The winner goes on the homepage for the week after.
      </p>
      <div className="mb-6 flex flex-wrap gap-2" role="group" aria-label="Entry status">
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
            {f} <span className="font-mono">({all.filter((e) => e.status === f).length})</span>
          </button>
        ))}
      </div>
      {shown.length === 0 ? (
        <p className="py-16 text-center text-sm text-muted-foreground">Nothing {filter}.</p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((e) => (
            <PullRow
              key={e.id}
              e={e}
              full={full}
              votes={inVote.has(e.id) ? (totals?.get(e.id) ?? 0) : null}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function PullRow({ e, full, votes }: { e: PullEntryAdmin; full: boolean; votes: number | null }) {
  const qc = useQueryClient();
  const { data: urls = [] } = useQuery({
    queryKey: ["pull", "photo", e.id],
    queryFn: () => (e.photo ? signedSellPhotoUrls([e.photo]) : Promise.resolve([])),
    staleTime: 8 * 60 * 1000,
  });
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const run = async (what: () => Promise<void>, done: string) => {
    setBusy(true);
    try {
      await what();
      await qc.invalidateQueries({ queryKey: ["pull"] });
      toast.success(done);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  };
  const small = "rounded border border-border px-3 py-1.5 text-xs";

  return (
    <li className="surface-glass flex flex-col gap-3 rounded-lg p-4">
      <div className="aspect-[3/4] overflow-hidden rounded border border-border">
        {!e.photo ? (
          <p className="p-4 text-center font-mono text-[11px] text-muted-foreground">
            Photo deleted (3-month clean-up)
          </p>
        ) : urls[0] ? (
          <img src={urls[0]} alt={e.card} className="h-full w-full object-cover" />
        ) : (
          <Loader2 className="m-auto mt-10 h-5 w-5 animate-spin text-neon" />
        )}
      </div>
      <div className="min-w-0">
        <p className="font-semibold break-words">{e.card}</p>
        <p className="text-xs text-muted-foreground break-words">{e.display_name}</p>
        <p className="mt-1 font-mono text-[11px] text-muted-foreground">
          Sent {new Date(e.created_at).toLocaleDateString("en-GB")}
          {votes != null && ` · in this week's vote · ${votes} vote${votes === 1 ? "" : "s"}`}
          {e.status === "approved" && votes == null && " · past week"}
        </p>
      </div>
      <div className="mt-auto flex flex-wrap items-center gap-2">
        {e.status !== "approved" && (
          <button
            type="button"
            className="admin-btn"
            disabled={busy || full || !e.photo}
            title={full ? "This week already has 8" : undefined}
            onClick={() => run(() => approvePull(e), "Approved — it's in this week's vote")}
          >
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {full ? "Week full (8)" : "Approve"}
          </button>
        )}
        {e.status === "approved" && (
          <button
            type="button"
            disabled={busy}
            className={`${small} hover:border-[var(--neon)]`}
            onClick={() => run(() => hidePull(e, "pending"), "Taken out of the vote")}
          >
            Take out of the vote
          </button>
        )}
        {e.status !== "rejected" && (
          <button
            type="button"
            disabled={busy}
            className={`${small} hover:border-destructive hover:text-destructive`}
            onClick={() => run(() => hidePull(e, "rejected"), "Rejected")}
          >
            Reject
          </button>
        )}
        {confirmDelete ? (
          <span className="flex flex-wrap items-center gap-2 text-xs">
            Delete it, its votes and photo?
            <button
              type="button"
              disabled={busy}
              className="rounded border border-destructive px-3 py-1.5 text-destructive"
              onClick={() => run(() => deletePull(e), "Deleted")}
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
    </li>
  );
}
