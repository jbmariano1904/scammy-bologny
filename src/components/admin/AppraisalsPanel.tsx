import { useEffect, useState } from "react";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Copy, Loader2 } from "lucide-react";
import { signedSellPhotoUrls } from "@/lib/sellPhotos";
import {
  deleteAppraisalPhotos,
  deleteAppraisalRecords,
  dueAppraisalPhotos,
  dueAppraisalRecords,
  plural,
} from "@/lib/communityRetention";
import { RetentionNotice } from "./PhotoRetention";
import {
  VERDICTS,
  appraisalsQueryOptions,
  communityPhotoUrl,
  deleteAppraisal,
  hideAppraisal,
  publishAppraisal,
  saveAppraisal,
  type Appraisal,
  type AppraisalDraft,
  type AppraisalStatus,
  type Verdict,
} from "@/lib/appraisals";

const FILTERS: AppraisalStatus[] = ["pending", "published", "rejected"];

/**
 * "Appraise my card": what visitors sent. Photos open through ten-minute links. Write the
 * appraisal, then publish (the chosen main photo is copied to public storage) or reject.
 */
export function AppraisalsPanel() {
  const { data: all } = useSuspenseQuery(appraisalsQueryOptions());
  const [filter, setFilter] = useState<AppraisalStatus>("pending");
  const qc = useQueryClient();
  const shown = all.filter((a) => a.status === filter);
  const due = dueAppraisalPhotos(all);
  const photoCount = due.reduce((n, d) => n + d.remove.length, 0);
  const old = dueAppraisalRecords(all);
  const oldCount = old.erase.length + old.stripEmail.length;
  const refresh = () => qc.invalidateQueries({ queryKey: ["appraisals"] });
  return (
    <div>
      <RetentionNotice
        count={photoCount}
        label={`${plural(photoCount, "photo")} past 3 months`}
        rule="not published: every photo · published: all but the main one"
        confirm={`Delete ${plural(photoCount, "photo")} for good? The appraisals stay, without them.`}
        onDelete={async () => {
          await deleteAppraisalPhotos(due);
          await refresh();
        }}
      />
      <RetentionNotice
        count={oldCount}
        label={`${plural(oldCount, "appraisal")} past 12 months`}
        rule="not published: deleted · published: only the email goes, it stays up"
        confirm={`Delete ${plural(old.erase.length, "unpublished appraisal")} and their photos, and the email of ${plural(old.stripEmail.length, "published one")}?`}
        onDelete={async () => {
          await deleteAppraisalRecords(old);
          await refresh();
        }}
      />
      <div className="mb-3" />
      <div className="mb-6 flex flex-wrap gap-2" role="group" aria-label="Appraisal status">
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
            {f} <span className="font-mono">({all.filter((a) => a.status === f).length})</span>
          </button>
        ))}
      </div>
      {shown.length === 0 ? (
        <p className="py-16 text-center text-sm text-muted-foreground">Nothing {filter}.</p>
      ) : (
        <ul className="space-y-4">
          {shown.map((a) => (
            <AppraisalRow key={a.id} a={a} />
          ))}
        </ul>
      )}
    </div>
  );
}

function AppraisalRow({ a }: { a: Appraisal }) {
  const qc = useQueryClient();
  const { data: urls = [] } = useQuery({
    queryKey: ["appraisals", "photos", a.id],
    queryFn: () => signedSellPhotoUrls(a.photos),
    staleTime: 8 * 60 * 1000,
  });
  const [main, setMain] = useState(a.main_photo ?? a.photos[0]);
  const [d, setD] = useState<AppraisalDraft>({
    value_min: a.value_min,
    value_max: a.value_max,
    verdict: a.verdict,
    note: a.note ?? "",
  });
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  useEffect(() => setMain(a.main_photo ?? a.photos[0]), [a.main_photo, a.photos]);

  const run = async (what: () => Promise<void>, done: string) => {
    setBusy(true);
    try {
      await what();
      await qc.invalidateQueries({ queryKey: ["appraisals"] });
      toast.success(done);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  };
  const num = (v: string) => (v.trim() === "" ? null : Number(v));

  return (
    <li className="surface-glass rounded-lg p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-semibold break-words">{a.card}</p>
        <span className="font-mono text-[11px] text-muted-foreground">
          {new Date(a.created_at).toLocaleString("en-GB")}
        </span>
      </div>
      <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
        <span>Shows as: {a.display_name ?? "anonymous"}</span>
        {a.email ? (
          <button
            type="button"
            className="inline-flex items-center gap-1 break-all hover:text-neon"
            onClick={() => {
              const email = a.email ?? "";
              navigator.clipboard
                .writeText(email)
                .then(() => toast.success("Email copied"))
                .catch(() => toast.error(email));
            }}
          >
            <Copy className="h-3 w-3" /> {a.email}
          </button>
        ) : (
          <span>Email deleted (12 months)</span>
        )}
        <span>Consent to publish: yes</span>
      </p>

      {a.photos_deleted_at && (
        <p className="mt-2 font-mono text-[11px] text-muted-foreground">
          {a.photos.length === 0 ? "Photos deleted" : "Other photos deleted"} (3-month clean-up) on{" "}
          {new Date(a.photos_deleted_at).toLocaleDateString("en-GB")}
        </p>
      )}
      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Photos">
        {a.photos.map((p, i) => (
          <button
            key={p}
            type="button"
            aria-pressed={main === p}
            title={main === p ? "Main photo (the one made public)" : "Use as main photo"}
            onClick={() => setMain(p)}
            className={`h-28 w-20 overflow-hidden rounded border ${
              main === p ? "border-[var(--neon)] shadow-[var(--glow-neon)]" : "border-border"
            }`}
          >
            {urls[i] ? (
              <img src={urls[i]} alt={`Photo ${i + 1}`} className="h-full w-full object-cover" />
            ) : (
              <Loader2 className="mx-auto h-4 w-4 animate-spin text-neon" />
            )}
          </button>
        ))}
        {a.public_photo && (
          <a
            href={communityPhotoUrl(a.public_photo)}
            target="_blank"
            rel="noreferrer"
            className="self-end font-mono text-[11px] text-neon"
          >
            Public photo ↗
          </a>
        )}
      </div>

      <div className="mt-3 grid gap-2 sm:grid-cols-[110px_110px_160px_minmax(0,1fr)]">
        <input
          inputMode="decimal"
          aria-label="Value from (€)"
          placeholder="€ from"
          className="admin-input font-mono"
          value={d.value_min ?? ""}
          onChange={(e) => setD({ ...d, value_min: num(e.target.value) })}
        />
        <input
          inputMode="decimal"
          aria-label="Value to (€)"
          placeholder="€ to"
          className="admin-input font-mono"
          value={d.value_max ?? ""}
          onChange={(e) => setD({ ...d, value_max: num(e.target.value) })}
        />
        <select
          aria-label="Verdict"
          className="admin-input"
          value={d.verdict ?? ""}
          onChange={(e) => setD({ ...d, verdict: (e.target.value || null) as Verdict | null })}
        >
          <option value="">Verdict…</option>
          {VERDICTS.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
        <input
          aria-label="Short note"
          placeholder="Short note (optional, 280 max)"
          maxLength={280}
          className="admin-input"
          value={d.note}
          onChange={(e) => setD({ ...d, note: e.target.value })}
        />
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          className="admin-btn"
          disabled={busy || !main}
          onClick={() =>
            run(
              () => publishAppraisal(a, d, main),
              a.status === "published" ? "Republished" : "Published",
            )
          }
        >
          {busy && <Loader2 className="h-4 w-4 animate-spin" />}
          {a.status === "published" ? "Update & republish" : "Publish"}
        </button>
        {a.status !== "published" && (
          <button
            type="button"
            disabled={busy}
            className="rounded border border-border px-3 py-1.5 text-xs hover:border-[var(--neon)]"
            onClick={() => run(() => saveAppraisal(a.id, d), "Saved")}
          >
            Save draft
          </button>
        )}
        {a.status === "published" && (
          <button
            type="button"
            disabled={busy}
            className="rounded border border-border px-3 py-1.5 text-xs hover:border-[var(--neon)]"
            onClick={() => run(() => hideAppraisal(a, "pending"), "Unpublished")}
          >
            Unpublish
          </button>
        )}
        {a.status !== "rejected" && (
          <button
            type="button"
            disabled={busy}
            className="rounded border border-border px-3 py-1.5 text-xs hover:border-destructive hover:text-destructive"
            onClick={() => run(() => hideAppraisal(a, "rejected"), "Rejected")}
          >
            Reject
          </button>
        )}
        {confirmDelete ? (
          <span className="flex flex-wrap items-center gap-2 text-xs">
            Delete it and every photo for good?
            <button
              type="button"
              disabled={busy}
              className="rounded border border-destructive px-3 py-1.5 text-destructive"
              onClick={() => run(() => deleteAppraisal(a), "Deleted")}
            >
              Yes, delete
            </button>
            <button
              type="button"
              className="rounded border border-border px-3 py-1.5"
              onClick={() => setConfirmDelete(false)}
            >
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
