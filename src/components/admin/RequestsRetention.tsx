import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { VisitorRequest } from "@/lib/requests";
import { SELL_BUCKET } from "@/lib/sellPhotos";
import { AdminModal } from "./AdminModal";

/** The privacy page promises these. Change both together. */
export const REQUEST_RETENTION_MONTHS = 12;
export const SELL_PHOTO_RETENTION_MONTHS = 3;

const monthsAgo = (n: number, now = new Date()) => {
  const d = new Date(now);
  d.setMonth(d.getMonth() - n);
  return d;
};
const photosOf = (r: VisitorRequest) =>
  Array.isArray(r.data.photos)
    ? r.data.photos.filter((p): p is string => typeof p === "string")
    : [];

/**
 * Manual clean-up for the retention periods on the privacy page — nothing is deleted on a
 * schedule. Each button opens an in-page confirmation that says exactly what will go.
 */
export function RequestsRetention({ requests }: { requests: VisitorRequest[] }) {
  const qc = useQueryClient();
  const [confirm, setConfirm] = useState<"photos" | "requests" | null>(null);
  const [working, setWorking] = useState(false);

  const photoCut = monthsAgo(SELL_PHOTO_RETENTION_MONTHS);
  const requestCut = monthsAgo(REQUEST_RETENTION_MONTHS);
  const oldPhotos = requests.filter(
    (r) => r.kind === "sell" && photosOf(r).length > 0 && new Date(r.created_at) < photoCut,
  );
  const oldRequests = requests.filter((r) => new Date(r.created_at) < requestCut);
  const photoCount = oldPhotos.reduce((n, r) => n + photosOf(r).length, 0);

  if (oldPhotos.length === 0 && oldRequests.length === 0) return null;

  const removePhotos = async (rows: VisitorRequest[]) => {
    const paths = rows.flatMap(photosOf);
    if (paths.length) {
      const { error } = await supabase.storage.from(SELL_BUCKET).remove(paths);
      if (error) throw error;
    }
  };

  const run = async () => {
    setWorking(true);
    try {
      if (confirm === "photos") {
        await removePhotos(oldPhotos);
        for (const r of oldPhotos) {
          const { error } = await supabase
            .from("requests")
            .update({ data: { ...r.data, photos: [], photos_deleted: photosOf(r).length } })
            .eq("id", r.id);
          if (error) throw error;
        }
        toast.success(`${photoCount} photo${photoCount === 1 ? "" : "s"} deleted`);
      } else if (confirm === "requests") {
        // Their photos go first, so nothing is left behind in the bucket.
        await removePhotos(oldRequests);
        const { error } = await supabase
          .from("requests")
          .delete()
          .in(
            "id",
            oldRequests.map((r) => r.id),
          );
        if (error) throw error;
        toast.success(
          `${oldRequests.length} request${oldRequests.length === 1 ? "" : "s"} deleted`,
        );
      }
      qc.invalidateQueries({ queryKey: ["requests"] });
      setConfirm(null);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't delete");
    } finally {
      setWorking(false);
    }
  };

  return (
    <div className="admin-panel mb-6 space-y-3 border-[rgba(255,45,26,0.45)] p-4">
      {oldPhotos.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm">
            <span className="text-neon">{oldPhotos.length}</span> sell request
            {oldPhotos.length === 1 ? " has" : "s have"} photos older than{" "}
            {SELL_PHOTO_RETENTION_MONTHS} months ({photoCount} photo{photoCount === 1 ? "" : "s"}).
            The privacy page promises to delete them.
          </p>
          <button type="button" className="admin-btn-ghost" onClick={() => setConfirm("photos")}>
            Delete those photos
          </button>
        </div>
      )}
      {oldRequests.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm">
            <span className="text-neon">{oldRequests.length}</span> request
            {oldRequests.length === 1 ? " is" : "s are"} older than {REQUEST_RETENTION_MONTHS}{" "}
            months. The privacy page promises to delete them.
          </p>
          <button type="button" className="admin-btn-ghost" onClick={() => setConfirm("requests")}>
            Delete those requests
          </button>
        </div>
      )}

      {confirm && (
        <AdminModal label="Confirm deletion" onClose={() => !working && setConfirm(null)}>
          <div className="admin-panel p-6">
            <h2 className="display-font text-xl font-extrabold uppercase tracking-[-0.03em]">
              {confirm === "photos"
                ? `Delete ${photoCount} photo${photoCount === 1 ? "" : "s"}?`
                : `Delete ${oldRequests.length} request${oldRequests.length === 1 ? "" : "s"}?`}
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {confirm === "photos"
                ? `From ${oldPhotos.length} sell request${oldPhotos.length === 1 ? "" : "s"} sent before ${photoCut.toLocaleDateString("en-GB")}. The requests stay; only the photos go. This can't be undone.`
                : `Everything sent before ${requestCut.toLocaleDateString("en-GB")}, with any photos still attached. This can't be undone.`}
            </p>
            <div className="mt-5 flex gap-3">
              <button type="button" className="admin-btn" disabled={working} onClick={run}>
                {working && <Loader2 className="h-4 w-4 animate-spin" />}
                Delete
              </button>
              <button
                type="button"
                className="admin-btn-ghost"
                disabled={working}
                onClick={() => setConfirm(null)}
              >
                Cancel
              </button>
            </div>
          </div>
        </AdminModal>
      )}
    </div>
  );
}
