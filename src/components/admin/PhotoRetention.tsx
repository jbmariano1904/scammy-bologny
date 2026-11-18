import { useState } from "react";
import { toast } from "sonner";

/**
 * A retention notice — "N photos past 3 months · Delete them" — with the confirmation in the
 * page, saying exactly what will go. Renders nothing when there's nothing due.
 */
export function RetentionNotice({
  count,
  label,
  rule,
  confirm,
  onDelete,
}: {
  count: number;
  /** e.g. "4 photos past 3 months" */
  label: string;
  rule: string;
  /** e.g. "Delete 4 photos for good? The entries stay, without them." */
  confirm: string;
  onDelete: () => Promise<void>;
}) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  if (count === 0) return null;
  return (
    <div className="surface-glass mb-3 flex flex-wrap items-center gap-2 rounded-lg p-3 text-xs">
      {confirming ? (
        <>
          <span>{confirm}</span>
          <button
            type="button"
            disabled={busy}
            className="rounded border border-destructive px-3 py-1.5 text-destructive"
            onClick={async () => {
              setBusy(true);
              try {
                await onDelete();
                toast.success("Done");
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
            className="rounded border border-border px-3 py-1.5"
            onClick={() => setConfirming(false)}
          >
            Cancel
          </button>
        </>
      ) : (
        <>
          <span className="text-neon">{label}</span>
          <span className="text-muted-foreground">· {rule}</span>
          <button
            type="button"
            className="ml-auto rounded border border-border px-3 py-1.5 hover:border-destructive hover:text-destructive"
            onClick={() => setConfirming(true)}
          >
            Delete them
          </button>
        </>
      )}
    </div>
  );
}
