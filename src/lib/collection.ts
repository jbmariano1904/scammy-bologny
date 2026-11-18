import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/**
 * Cards from the customer's own collection (Pedido 19). Never certified by the shop: no
 * certificate, no wallet pass, always "From my collection".
 *
 * Photos: originals in the private bucket collection-photos (<user>/…), opened through ten-minute
 * links by the owner and the admins. When the admin approves a card for the public vault, copies
 * go to collection-public. Public copies are removed before anything that takes the card off the
 * public vault (deleting or editing it, the vault turning private), so they never outlive it.
 */
export const COLLECTION_MAX = 50;
export const PRIVATE_BUCKET = "collection-photos";
export const PUBLIC_BUCKET = "collection-public";
/** Before shrinking. After cropping a photo weighs a few hundred KB. */
export const PHOTO_MAX_BYTES = 8 * 1024 * 1024;
export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];

export type CollectionStatus = "private" | "pending" | "approved" | "rejected";

export type CollectionCard = {
  id: string;
  user_id: string;
  name: string;
  card_number: string | null;
  collection: string | null;
  front_path: string;
  back_path: string | null;
  sort: number;
  status: CollectionStatus;
  review_note: string | null;
  public_front: string | null;
  public_back: string | null;
  reviewed_at: string | null;
  photos_deleted_at: string | null;
  created_at: string;
};

/** With ten-minute links to the private photos (owner or admin). */
export type CollectionCardView = CollectionCard & {
  frontUrl: string | null;
  backUrl: string | null;
};

export const STATUS_LABEL: Record<CollectionStatus, string> = {
  private: "Private",
  pending: "Pending review",
  approved: "On your public vault",
  rejected: "Rejected",
};

export function photoProblem(file: File): string | null {
  if (!PHOTO_TYPES.includes(file.type)) return "JPG, PNG or WebP only.";
  if (file.size > PHOTO_MAX_BYTES) return "8 MB at most per photo.";
  return null;
}

export type CardFields = { name: string; card_number: string; collection: string };

export function fieldsProblem(f: CardFields): string | null {
  if (!f.name.trim()) return "Name the card.";
  if (f.name.trim().length > 120) return "Keep the name under 120 characters.";
  if (f.card_number.trim().length > 30) return "The numbering is too long (30 at most).";
  if (f.collection.trim().length > 120) return "The collection is too long (120 at most).";
  return null;
}

const clean = (f: CardFields) => ({
  name: f.name.trim(),
  card_number: f.card_number.trim() || null,
  collection: f.collection.trim() || null,
});

export const publicPhotoUrl = (path: string) =>
  supabase.storage.from(PUBLIC_BUCKET).getPublicUrl(path).data.publicUrl;

async function signed(paths: string[]): Promise<Map<string, string>> {
  const list = paths.filter(Boolean);
  if (list.length === 0) return new Map();
  const { data } = await supabase.storage.from(PRIVATE_BUCKET).createSignedUrls(list, 600);
  return new Map(
    (Array.isArray(data) ? data : []).flatMap((d) =>
      d.signedUrl && d.path ? [[d.path, d.signedUrl] as const] : [],
    ),
  );
}

async function withUrls(rows: CollectionCard[]): Promise<CollectionCardView[]> {
  const live = rows.filter((r) => !r.photos_deleted_at);
  const urls = await signed(live.flatMap((r) => [r.front_path, r.back_path ?? ""]));
  return rows.map((r) => ({
    ...r,
    frontUrl: r.photos_deleted_at ? null : (urls.get(r.front_path) ?? null),
    backUrl: r.photos_deleted_at || !r.back_path ? null : (urls.get(r.back_path) ?? null),
  }));
}

const asCards = (data: unknown[] | null) => (data ?? []).map((r) => ({ ...(r as CollectionCard) }));

export const myCollectionQueryOptions = (userId: string | undefined) =>
  queryOptions({
    queryKey: ["collection", "mine", userId],
    enabled: Boolean(userId),
    staleTime: 8 * 60_000, // the photo links last ten minutes
    queryFn: async (): Promise<CollectionCardView[]> => {
      const { data, error } = await supabase
        .from("collection_cards")
        .select("*")
        .eq("user_id", userId!)
        .order("sort")
        .order("created_at");
      if (error) throw error;
      return withUrls(asCards(data));
    },
  });

/** A public vault's approved cards, only the fields the vault shows. */
export type PublicCollectionCard = {
  id: string;
  name: string;
  card_number: string | null;
  collection: string | null;
  public_front: string;
  public_back: string | null;
  sort: number;
};

export const publicCollectionQueryOptions = (handle: string) =>
  queryOptions({
    queryKey: ["collection", "public", handle.toLowerCase()],
    queryFn: async (): Promise<PublicCollectionCard[]> => {
      if (!/^[A-Za-z0-9_]{3,22}$/.test(handle)) return [];
      const { data, error } = await supabase.rpc("public_collection", { p_handle: handle });
      if (error) return [];
      return (data ?? []) as PublicCollectionCard[];
    },
  });

async function uploadPhoto(userId: string, blob: Blob, side: "front" | "back"): Promise<string> {
  const ext = blob.type === "image/webp" ? "webp" : "jpg";
  const path = `${userId}/${crypto.randomUUID()}-${side}.${ext}`;
  const { error } = await supabase.storage
    .from(PRIVATE_BUCKET)
    .upload(path, blob, { contentType: blob.type, upsert: false });
  if (error) throw new Error(`Couldn't upload the photo: ${error.message}`);
  return path;
}

const removeFrom = async (bucket: string, paths: (string | null | undefined)[]) => {
  const list = paths.filter((p): p is string => Boolean(p));
  if (list.length === 0) return;
  const { error } = await supabase.storage.from(bucket).remove(list);
  if (error) throw new Error(error.message);
};

/** Takes a card's public copies down — before anything that removes it from the public vault. */
const dropPublic = (c: Pick<CollectionCard, "public_front" | "public_back">) =>
  removeFrom(PUBLIC_BUCKET, [c.public_front, c.public_back]);

export async function addCollectionCard(
  userId: string,
  fields: CardFields,
  front: Blob,
  back: Blob | null,
  sort: number,
): Promise<void> {
  const problem = fieldsProblem(fields);
  if (problem) throw new Error(problem);
  const frontPath = await uploadPhoto(userId, front, "front");
  const backPath = back
    ? await uploadPhoto(userId, back, "back").catch(async (e) => {
        await removeFrom(PRIVATE_BUCKET, [frontPath]);
        throw e;
      })
    : null;
  const { error } = await supabase.from("collection_cards").insert({
    user_id: userId,
    ...clean(fields),
    front_path: frontPath,
    back_path: backPath,
    sort,
  });
  if (error) {
    await removeFrom(PRIVATE_BUCKET, [frontPath, backPath]);
    throw new Error(error.message);
  }
}

/**
 * Edits a card. New photos replace the old ones (deleted after). Any change of content sends the
 * card back for review, so its public copies go first.
 */
export async function updateCollectionCard(
  card: CollectionCard,
  fields: CardFields,
  front: Blob | null,
  back: Blob | null | "remove",
): Promise<void> {
  const problem = fieldsProblem(fields);
  if (problem) throw new Error(problem);
  await dropPublic(card);
  const frontPath = front ? await uploadPhoto(card.user_id, front, "front") : card.front_path;
  const backPath =
    back === "remove"
      ? null
      : back
        ? await uploadPhoto(card.user_id, back, "back")
        : card.back_path;
  const { error } = await supabase
    .from("collection_cards")
    .update({ ...clean(fields), front_path: frontPath, back_path: backPath })
    .eq("id", card.id);
  if (error) {
    await removeFrom(PRIVATE_BUCKET, [
      frontPath !== card.front_path ? frontPath : null,
      backPath !== card.back_path ? backPath : null,
    ]);
    throw new Error(error.message);
  }
  await removeFrom(PRIVATE_BUCKET, [
    frontPath !== card.front_path ? card.front_path : null,
    backPath !== card.back_path ? card.back_path : null,
  ]).catch(() => {});
}

/** Deletes a card and every photo of it, public copies first. */
export async function deleteCollectionCard(card: CollectionCard): Promise<void> {
  await dropPublic(card);
  const { error } = await supabase.from("collection_cards").delete().eq("id", card.id);
  if (error) throw new Error(error.message);
  await removeFrom(PRIVATE_BUCKET, [card.front_path, card.back_path]).catch(() => {});
}

/** Moves a card one place up or down; the whole list is renumbered 0, 1, 2… */
export async function moveCollectionCard(
  cards: CollectionCard[],
  id: string,
  by: -1 | 1,
): Promise<void> {
  const list = [...cards];
  const i = list.findIndex((c) => c.id === id);
  const j = i + by;
  if (i < 0 || j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
  const changed = list.map((c, k) => ({ c, k })).filter(({ c, k }) => c.sort !== k);
  for (const { c, k } of changed) {
    const { error } = await supabase.from("collection_cards").update({ sort: k }).eq("id", c.id);
    if (error) throw new Error(error.message);
  }
}

/** Before the vault turns private: the public copies come down (the database clears the rest). */
export async function dropMyPublicCopies(userId: string): Promise<void> {
  const { data } = await supabase
    .from("collection_cards")
    .select("public_front, public_back")
    .eq("user_id", userId)
    .not("public_front", "is", null);
  await removeFrom(
    PUBLIC_BUCKET,
    (data ?? []).flatMap((r) => [r.public_front, r.public_back]),
  );
}

/** Before deleting the account: every photo of every card, private and public. */
export async function purgeMyCollection(userId: string): Promise<void> {
  const { data } = await supabase
    .from("collection_cards")
    .select("front_path, back_path, public_front, public_back")
    .eq("user_id", userId);
  const rows = data ?? [];
  await removeFrom(
    PUBLIC_BUCKET,
    rows.flatMap((r) => [r.public_front, r.public_back]),
  );
  await removeFrom(
    PRIVATE_BUCKET,
    rows.flatMap((r) => [r.front_path, r.back_path]),
  );
}

// ── Admin ────────────────────────────────────────────────────────────────────────────────────

export type AdminCollectionCard = CollectionCardView & { handle: string | null };

export const adminCollectionQueryOptions = () =>
  queryOptions({
    queryKey: ["collection", "admin"],
    staleTime: 8 * 60_000,
    queryFn: async (): Promise<AdminCollectionCard[]> => {
      const [cards, profiles] = await Promise.all([
        supabase
          .from("collection_cards")
          .select("*")
          .in("status", ["pending", "approved", "rejected"])
          .order("created_at"),
        supabase.from("profiles").select("user_id, handle"),
      ]);
      if (cards.error) throw cards.error;
      const handle = new Map((profiles.data ?? []).map((p) => [p.user_id, p.handle]));
      const views = await withUrls(asCards(cards.data));
      return views.map((c) => ({ ...c, handle: handle.get(c.user_id) ?? null }));
    },
  });

/** Admin: copies the photos to public storage, then approves. */
export async function approveCollectionCard(c: CollectionCard): Promise<void> {
  const copy = async (path: string | null, side: string) => {
    if (!path) return null;
    const { data: blob, error } = await supabase.storage.from(PRIVATE_BUCKET).download(path);
    if (error || !blob) throw new Error(error?.message ?? "Couldn't read the photo.");
    const ext = path.endsWith(".webp") ? "webp" : "jpg";
    const target = `${c.user_id}/${c.id}-${crypto.randomUUID().slice(0, 8)}-${side}.${ext}`;
    const { error: e2 } = await supabase.storage
      .from(PUBLIC_BUCKET)
      .upload(target, blob, { contentType: blob.type || `image/${ext === "jpg" ? "jpeg" : ext}` });
    if (e2) throw new Error(e2.message);
    return target;
  };
  const front = await copy(c.front_path, "front");
  const back = await copy(c.back_path, "back").catch(async (e) => {
    await removeFrom(PUBLIC_BUCKET, [front]);
    throw e;
  });
  const { error } = await supabase.rpc("review_collection_card", {
    p_id: c.id,
    p_status: "approved",
    p_note: null as unknown as string,
    p_public_front: front as string,
    p_public_back: back as string,
  });
  if (error) {
    await removeFrom(PUBLIC_BUCKET, [front, back]);
    throw new Error(error.message);
  }
  await dropPublic(c).catch(() => {}); // an older copy, if there was one
}

/** Admin: rejects (public copies down first), with an optional note the owner sees. */
export async function rejectCollectionCard(c: CollectionCard, note: string): Promise<void> {
  await dropPublic(c);
  const { error } = await supabase.rpc("review_collection_card", {
    p_id: c.id,
    p_status: "rejected",
    p_note: note.trim().slice(0, 200),
    p_public_front: null as unknown as string,
    p_public_back: null as unknown as string,
  });
  if (error) throw new Error(error.message);
}

/** Admin: deletes the card and all its photos. */
export async function adminDeleteCollectionCard(c: CollectionCard): Promise<void> {
  await dropPublic(c);
  const { error } = await supabase.from("collection_cards").delete().eq("id", c.id);
  if (error) throw new Error(error.message);
  await removeFrom(PRIVATE_BUCKET, [c.front_path, c.back_path]).catch(() => {});
}

/** Rejected cards whose photos are past 3 months (counted from the rejection). */
export function dueRejectedPhotos(list: CollectionCard[], now = new Date()) {
  const cut = new Date(now);
  cut.setMonth(cut.getMonth() - 3);
  return list.filter(
    (c) =>
      c.status === "rejected" &&
      !c.photos_deleted_at &&
      new Date(c.reviewed_at ?? c.created_at) < cut,
  );
}

export async function deleteRejectedPhotos(list: CollectionCard[]): Promise<void> {
  await removeFrom(
    PRIVATE_BUCKET,
    list.flatMap((c) => [c.front_path, c.back_path]),
  );
  for (const c of list) {
    const { error } = await supabase.rpc("mark_collection_photos_deleted", { p_id: c.id });
    if (error) throw new Error(error.message);
  }
}

/** Admin: how many cards wait for review (the badge on the tab). */
export const pendingCollectionCountQueryOptions = () =>
  queryOptions({
    queryKey: ["collection", "pending-count"],
    queryFn: async (): Promise<number> => {
      const { count, error } = await supabase
        .from("collection_cards")
        .select("id", { count: "exact", head: true })
        .eq("status", "pending");
      return error ? 0 : (count ?? 0);
    },
  });
