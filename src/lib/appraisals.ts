import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { markSent, tooSoonMessage } from "@/lib/formGuard";
import { SELL_BUCKET, uploadSellPhoto } from "@/lib/sellPhotos";

/**
 * "Appraise my card" (Pedido 17). Visitors send a card and photos; the photos go to the private
 * sell-photos bucket (appraise/ folder). Nothing is public until the admin publishes it — then
 * only the main photo is copied to the public community-photos bucket.
 */
export const VERDICTS = ["Hold", "Grade it", "Sell now"] as const;
export type Verdict = (typeof VERDICTS)[number];
export type AppraisalStatus = "pending" | "published" | "rejected";
export const APPRAISE_MAX_PHOTOS = 4;
export const COMMUNITY_BUCKET = "community-photos";

export type PublishedAppraisal = {
  id: string;
  card: string;
  display_name: string | null;
  value_min: number;
  value_max: number;
  verdict: Verdict;
  note: string | null;
  public_photo: string;
  published_at: string;
};

export type Appraisal = {
  id: string;
  card: string;
  photos: string[];
  display_name: string | null;
  /** Deleted (null) 12 months after sending, when the appraisal stays published. */
  email: string | null;
  value_min: number | null;
  value_max: number | null;
  verdict: Verdict | null;
  note: string | null;
  status: AppraisalStatus;
  public_photo: string | null;
  /** The private photo chosen as main when publishing; kept while it's published. */
  main_photo: string | null;
  photos_deleted_at: string | null;
  created_at: string;
  published_at: string | null;
};

export const communityPhotoUrl = (path: string) =>
  supabase.storage.from(COMMUNITY_BUCKET).getPublicUrl(path).data.publicUrl;

export type AppraisalInput = {
  card: string;
  files: File[];
  displayName: string;
  email: string;
  consent: boolean;
};

/** Mirrors the table's CHECKs. Null when it's fine to send. */
export function appraisalProblem(i: AppraisalInput): string | null {
  const card = i.card.trim();
  const email = i.email.trim();
  if (!card) return "Tell us which card it is.";
  if (card.length > 300) return "Keep the card description under 300 characters.";
  if (i.files.length === 0) return "Add at least one photo — the front is enough.";
  if (i.files.length > APPRAISE_MAX_PHOTOS) return `${APPRAISE_MAX_PHOTOS} photos at most.`;
  if (i.displayName.trim().length > 40) return "The name to show is too long (max 40).";
  if (!email) return "Please fill in your email.";
  if (email.length > 254 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))
    return "That email doesn't look right.";
  if (!i.consent) return "Tick the box so we can publish the appraisal.";
  return null;
}

/** Uploads the photos and files the appraisal. Throws on any failure. */
export async function sendAppraisal(
  i: AppraisalInput,
  onProgress: (msg: string) => void = () => {},
): Promise<void> {
  const problem = appraisalProblem(i) ?? tooSoonMessage();
  if (problem) throw new Error(problem);
  const photos: string[] = [];
  for (const [n, file] of i.files.entries()) {
    onProgress(`Uploading photo ${n + 1} of ${i.files.length}…`);
    photos.push(await uploadSellPhoto(file, "appraise/"));
  }
  onProgress("");
  // No .select(): visitors can't read the table back.
  const { error } = await supabase.from("appraisals").insert({
    card: i.card.trim(),
    photos,
    display_name: i.displayName.trim() || null,
    email: i.email.trim(),
    consent: true,
  });
  if (error) throw new Error(error.message);
  markSent();
}

export const publishedAppraisalsQueryOptions = () =>
  queryOptions({
    queryKey: ["appraisals", "published"],
    queryFn: async (): Promise<PublishedAppraisal[]> => {
      const { data, error } = await supabase.rpc("published_appraisals");
      if (error) return [];
      return (data ?? []).map((a) => ({
        ...a,
        value_min: Number(a.value_min),
        value_max: Number(a.value_max),
        verdict: a.verdict as Verdict,
      }));
    },
  });

// ── Admin ────────────────────────────────────────────────────────────────────────────────────

export const appraisalsQueryOptions = () =>
  queryOptions({
    queryKey: ["appraisals", "all"],
    queryFn: async (): Promise<Appraisal[]> => {
      const { data, error } = await supabase
        .from("appraisals")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []).map((a) => ({
        ...a,
        value_min: a.value_min == null ? null : Number(a.value_min),
        value_max: a.value_max == null ? null : Number(a.value_max),
        verdict: a.verdict as Verdict | null,
        status: a.status as AppraisalStatus,
      }));
    },
  });

export type AppraisalDraft = {
  value_min: number | null;
  value_max: number | null;
  verdict: Verdict | null;
  note: string;
};

export function draftProblem(d: AppraisalDraft): string | null {
  if (d.value_min == null || d.value_max == null) return "Fill in both values.";
  if (d.value_min < 0 || d.value_max < d.value_min)
    return "The maximum must be at least the minimum.";
  if (!d.verdict) return "Pick a verdict.";
  if (d.note.length > 280) return "Keep the note under 280 characters.";
  return null;
}

/** Saves the appraisal without changing who can see it. */
export async function saveAppraisal(id: string, d: AppraisalDraft): Promise<void> {
  const { error } = await supabase
    .from("appraisals")
    .update({ ...d, note: d.note.trim() || null })
    .eq("id", id);
  if (error) throw new Error(error.message);
}

/** Copies the chosen photo to the public bucket, then publishes. */
export async function publishAppraisal(a: Appraisal, d: AppraisalDraft, main: string) {
  const problem = draftProblem(d);
  if (problem) throw new Error(problem);
  const { data: blob, error: e1 } = await supabase.storage.from(SELL_BUCKET).download(main);
  if (e1 || !blob) throw new Error(e1?.message ?? "Couldn't read the photo.");
  const ext = main.split(".").pop() ?? "webp";
  const path = `appraisals/${a.id}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
  const { error: e2 } = await supabase.storage
    .from(COMMUNITY_BUCKET)
    .upload(path, blob, { contentType: blob.type || "image/webp", upsert: false });
  if (e2) throw new Error(e2.message);
  const { error: e3 } = await supabase
    .from("appraisals")
    .update({
      ...d,
      note: d.note.trim() || null,
      status: "published",
      public_photo: path,
      main_photo: main,
      published_at: new Date().toISOString(),
    })
    .eq("id", a.id);
  if (e3) {
    await supabase.storage.from(COMMUNITY_BUCKET).remove([path]);
    throw new Error(e3.message);
  }
  if (a.public_photo) await supabase.storage.from(COMMUNITY_BUCKET).remove([a.public_photo]);
}

/** Back to pending or to rejected: off the public page, public photo removed. */
export async function hideAppraisal(a: Appraisal, status: "pending" | "rejected") {
  const { error } = await supabase
    .from("appraisals")
    .update({ status, public_photo: null, published_at: null })
    .eq("id", a.id);
  if (error) throw new Error(error.message);
  if (a.public_photo) await supabase.storage.from(COMMUNITY_BUCKET).remove([a.public_photo]);
}

/** Deletes the appraisal and every photo of it, private and public. */
export async function deleteAppraisal(a: Appraisal) {
  const { error } = await supabase.from("appraisals").delete().eq("id", a.id);
  if (error) throw new Error(error.message);
  if (a.photos.length) await supabase.storage.from(SELL_BUCKET).remove(a.photos);
  if (a.public_photo) await supabase.storage.from(COMMUNITY_BUCKET).remove([a.public_photo]);
}
