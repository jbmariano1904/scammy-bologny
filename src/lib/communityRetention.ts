import { supabase } from "@/integrations/supabase/client";
import { SELL_BUCKET } from "@/lib/sellPhotos";
import { COMMUNITY_BUCKET, deleteAppraisal, type Appraisal } from "@/lib/appraisals";
import { deletePull, type PullEntryAdmin } from "@/lib/pull";

/**
 * Photo retention for "Appraise my card" and "Pull of the week": 3 months, like "Sell to us".
 * Done by hand from the admin — nothing is deleted on a schedule.
 *  - Appraisals not published (pending/rejected): every photo, 3 months after sending.
 *  - Published appraisals: the private photos other than the main one, 3 months after sending;
 *    the main photo (and its public copy) stays while it's published.
 *  - Pull entries not approved: the photo, 3 months after sending.
 *  - Approved entries (winners included): both copies, 3 months after the end of their vote week
 *    — well after a winner's week on the homepage.
 * And the rest, at 12 months:
 *  - Appraisals: deleted 12 months after sending; a published one stays up, its email deleted.
 *  - Pull entries: deleted (with their votes) 12 months after the end of their vote week.
 */
export const COMMUNITY_PHOTO_MONTHS = 3;
export const COMMUNITY_RECORD_MONTHS = 12;
const DAY = 86_400_000;

const plusMonths = (d: Date, n: number) => {
  const x = new Date(d);
  x.setMonth(x.getMonth() + n);
  return x;
};

export type DueAppraisal = { a: Appraisal; remove: string[]; keep: string[] };

export function dueAppraisalPhotos(list: Appraisal[], now = new Date()): DueAppraisal[] {
  return list.flatMap((a) => {
    if (a.photos.length === 0) return [];
    if (plusMonths(new Date(a.created_at), COMMUNITY_PHOTO_MONTHS) > now) return [];
    const main = a.status === "published" ? (a.main_photo ?? a.photos[0]) : null;
    const remove = a.photos.filter((p) => p !== main);
    return remove.length ? [{ a, remove, keep: a.photos.filter((p) => p === main) }] : [];
  });
}

export async function deleteAppraisalPhotos(due: DueAppraisal[]): Promise<void> {
  const paths = due.flatMap((d) => d.remove);
  if (paths.length) {
    const { error } = await supabase.storage.from(SELL_BUCKET).remove(paths);
    if (error) throw new Error(error.message);
  }
  for (const d of due) {
    const { error } = await supabase
      .from("appraisals")
      .update({ photos: d.keep, photos_deleted_at: now() })
      .eq("id", d.a.id);
    if (error) throw new Error(error.message);
  }
}

// ponytail: the week starts on a Lisbon Monday; a UTC midnight is off by an hour at most,
// which doesn't matter months out.
const weekEnd = (e: PullEntryAdmin) =>
  new Date(new Date(`${e.week}T00:00:00Z`).getTime() + 7 * DAY);

/** When an entry's photos are due: 3 months after sending, or after its vote week if approved. */
export function pullPhotoDue(e: PullEntryAdmin): Date {
  if (e.status === "approved") return plusMonths(weekEnd(e), COMMUNITY_PHOTO_MONTHS);
  return plusMonths(new Date(e.created_at), COMMUNITY_PHOTO_MONTHS);
}

export function duePullPhotos(list: PullEntryAdmin[], current = new Date()): PullEntryAdmin[] {
  return list.filter((e) => (e.photo || e.public_photo) && pullPhotoDue(e) <= current);
}

export async function deletePullPhotos(due: PullEntryAdmin[]): Promise<void> {
  const priv = due.flatMap((e) => (e.photo ? [e.photo] : []));
  const pub = due.flatMap((e) => (e.public_photo ? [e.public_photo] : []));
  if (priv.length) {
    const { error } = await supabase.storage.from(SELL_BUCKET).remove(priv);
    if (error) throw new Error(error.message);
  }
  if (pub.length) {
    const { error } = await supabase.storage.from(COMMUNITY_BUCKET).remove(pub);
    if (error) throw new Error(error.message);
  }
  for (const e of due) {
    const { error } = await supabase
      .from("pull_entries")
      .update({ photo: null, public_photo: null, photos_deleted_at: now() })
      .eq("id", e.id);
    if (error) throw new Error(error.message);
  }
}

/** Appraisals past 12 months: delete the unpublished ones, strip the email off published ones. */
export function dueAppraisalRecords(list: Appraisal[], current = new Date()) {
  const old = list.filter(
    (a) => plusMonths(new Date(a.created_at), COMMUNITY_RECORD_MONTHS) <= current,
  );
  return {
    erase: old.filter((a) => a.status !== "published"),
    stripEmail: old.filter((a) => a.status === "published" && a.email),
  };
}

export async function deleteAppraisalRecords(due: ReturnType<typeof dueAppraisalRecords>) {
  for (const a of due.erase) await deleteAppraisal(a);
  if (due.stripEmail.length) {
    const { error } = await supabase
      .from("appraisals")
      .update({ email: null })
      .in(
        "id",
        due.stripEmail.map((a) => a.id),
      );
    if (error) throw new Error(error.message);
  }
}

/** Pull entries 12 months past the end of their vote week. */
export function duePullRecords(list: PullEntryAdmin[], current = new Date()): PullEntryAdmin[] {
  return list.filter((e) => plusMonths(weekEnd(e), COMMUNITY_RECORD_MONTHS) <= current);
}

export async function deletePullRecords(due: PullEntryAdmin[]) {
  for (const e of due) await deletePull(e);
}

const now = () => new Date().toISOString();

/** "1 photo", "4 photos", "2 entries". */
export const plural = (n: number, word: string) =>
  `${n} ${n === 1 ? word : word.endsWith("y") ? `${word.slice(0, -1)}ies` : `${word}s`}`;
