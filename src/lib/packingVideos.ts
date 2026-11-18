import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/**
 * "Packed on camera" (Pedido 16): the video of each order being packed. Private bucket — the
 * admin uploads, the buyer watches their own through a link that lasts ten minutes, nobody else
 * sees it (not even the public certificate page).
 */
export const PACKING_BUCKET = "packing-videos";
export const PACKING_MAX_BYTES = 30 * 1024 * 1024;

const TYPES: Record<string, string> = { mp4: "video/mp4", mov: "video/quicktime" };

export function videoProblem(file: File): string | null {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (!TYPES[ext] && !Object.values(TYPES).includes(file.type)) return "MP4 or MOV only.";
  if (file.size > PACKING_MAX_BYTES) return `That's ${formatBytes(file.size)} — 30 MB at most.`;
  return null;
}

export function formatBytes(n: number): string {
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

/** Admin: uploads the video for a purchase, replacing (and deleting) any earlier one. */
export async function uploadPackingVideo(
  purchaseId: string,
  file: File,
  previous: string | null,
): Promise<string> {
  const problem = videoProblem(file);
  if (problem) throw new Error(problem);
  const ext = file.name.split(".").pop()?.toLowerCase() === "mov" ? "mov" : "mp4";
  const path = `${purchaseId}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage
    .from(PACKING_BUCKET)
    .upload(path, file, { contentType: TYPES[ext], upsert: false });
  if (error) throw new Error(error.message);
  const { error: e2 } = await supabase
    .from("purchases")
    .update({ packing_video_path: path })
    .eq("id", purchaseId);
  if (e2) throw new Error(e2.message);
  if (previous) await supabase.storage.from(PACKING_BUCKET).remove([previous]);
  return path;
}

/** Admin: removes the video from a purchase. */
export async function removePackingVideo(purchaseId: string, path: string): Promise<void> {
  const { error } = await supabase
    .from("purchases")
    .update({ packing_video_path: null })
    .eq("id", purchaseId);
  if (error) throw new Error(error.message);
  await supabase.storage.from(PACKING_BUCKET).remove([path]);
}

/** A link to watch the video for ten minutes. Only works for the admin and the buyer. */
export async function packingVideoUrl(path: string): Promise<string> {
  const { data, error } = await supabase.storage.from(PACKING_BUCKET).createSignedUrl(path, 600);
  if (error || !data?.signedUrl) throw new Error(error?.message ?? "Couldn't open the video.");
  return data.signedUrl;
}

/** Admin: every packing video and its size, to keep an eye on the space. */
export const packingUsageQueryOptions = () =>
  queryOptions({
    queryKey: ["packing-usage"],
    queryFn: async (): Promise<{ path: string; bytes: number }[]> => {
      const { data, error } = await supabase.rpc("packing_video_usage");
      if (error) return [];
      return (data ?? []).map((r) => ({ path: r.path, bytes: Number(r.bytes) }));
    },
  });

/** Packing videos are kept for 12 months after the sale; after that the admin deletes them. */
export const PACKING_KEEP_MONTHS = 12;

type ExpiredVideo = { id: string; packing_video_path: string };

/** Admin: purchases whose packing video is older than 12 months. */
export const expiredVideosQueryOptions = () =>
  queryOptions({
    queryKey: ["packing-usage", "expired"],
    queryFn: async (): Promise<ExpiredVideo[]> => {
      const cutoff = new Date();
      cutoff.setMonth(cutoff.getMonth() - PACKING_KEEP_MONTHS);
      const { data, error } = await supabase
        .from("purchases")
        .select("id, packing_video_path")
        .not("packing_video_path", "is", null)
        .lt("purchased_at", cutoff.toISOString());
      if (error) return [];
      return (data ?? []) as ExpiredVideo[];
    },
  });

/** Admin: deletes those videos (the purchase and its certificate stay). */
export async function deleteExpiredVideos(rows: ExpiredVideo[]): Promise<void> {
  if (rows.length === 0) return;
  const { error } = await supabase
    .from("purchases")
    .update({ packing_video_path: null })
    .in(
      "id",
      rows.map((r) => r.id),
    );
  if (error) throw new Error(error.message);
  await supabase.storage.from(PACKING_BUCKET).remove(rows.map((r) => r.packing_video_path));
}
