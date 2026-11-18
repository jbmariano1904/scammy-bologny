import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { markSent, tooSoonMessage } from "@/lib/formGuard";
import { SELL_BUCKET, uploadSellPhoto } from "@/lib/sellPhotos";
import { COMMUNITY_BUCKET } from "@/lib/appraisals";

/**
 * "Pull of the week" (Pedido 17). Entries go to the private bucket (pull/ folder) and wait for
 * the admin. Approved ones (8 a week at most) are voted on until Sunday 23:59, Lisbon time.
 * One vote per browser per week: a random id kept here, a unique (week, voter) in the database.
 * It stops accidental double votes, not someone set on cheating — fine with no prizes at stake.
 */
export const PULL_MAX_PER_WEEK = 8;
export type PullStatus = "pending" | "approved" | "rejected";

export type PullEntry = {
  id: string;
  card: string;
  display_name: string;
  public_photo: string;
  week: string;
};
export type PullWinner = {
  entry_id: string;
  card: string;
  display_name: string;
  public_photo: string;
  votes: number;
  week: string;
};
export type PullEntryAdmin = {
  id: string;
  week: string;
  card: string;
  display_name: string;
  photo: string | null;
  public_photo: string | null;
  photos_deleted_at: string | null;
  status: PullStatus;
  created_at: string;
  approved_at: string | null;
};

const VOTER_KEY = "scammy:pull-voter";
const voteKey = (week: string) => `scammy:pull-vote:${week}`;
let memoryVoter: string | null = null;

/** This browser's random voter id (kept in local storage; in memory if storage is blocked). */
export function voterId(): string {
  try {
    let id = localStorage.getItem(VOTER_KEY);
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(VOTER_KEY, id);
    }
    return id;
  } catch {
    memoryVoter ??= crypto.randomUUID();
    return memoryVoter;
  }
}

/** Which entry this browser voted for this week, if any. */
export function myVote(week: string): string | null {
  try {
    return localStorage.getItem(voteKey(week));
  } catch {
    return null;
  }
}

/** Casts the vote. False when this browser had already voted this week. */
export async function castVote(entryId: string, week: string): Promise<boolean> {
  const { data, error } = await supabase.rpc("cast_pull_vote", {
    p_entry: entryId,
    p_voter: voterId(),
  });
  if (error) throw new Error(error.message);
  try {
    if (data) localStorage.setItem(voteKey(week), entryId);
  } catch {
    // storage blocked: the database still holds the one vote
  }
  return Boolean(data);
}

export type PullInput = { card: string; displayName: string; file: File | null; consent: boolean };

export function pullProblem(i: PullInput): string | null {
  if (!i.file) return "Add the photo of your pull.";
  if (!i.card.trim()) return "Name the card.";
  if (i.card.trim().length > 200) return "Keep the card name under 200 characters.";
  if (!i.displayName.trim()) return "Add a name or handle to show.";
  if (i.displayName.trim().length > 40) return "The name is too long (max 40).";
  if (!i.consent) return "Tick the box so we can show your pull.";
  return null;
}

export async function sendPullEntry(i: PullInput): Promise<void> {
  const problem = pullProblem(i) ?? tooSoonMessage();
  if (problem) throw new Error(problem);
  const photo = await uploadSellPhoto(i.file!, "pull/");
  const { error } = await supabase.from("pull_entries").insert({
    card: i.card.trim(),
    display_name: i.displayName.trim(),
    photo,
    consent: true,
  });
  if (error) throw new Error(error.message);
  markSent();
}

export const pullWeekQueryOptions = () =>
  queryOptions({
    queryKey: ["pull", "week"],
    queryFn: async (): Promise<PullEntry[]> => {
      const { data, error } = await supabase.rpc("pull_week_entries");
      if (error) return [];
      return data ?? [];
    },
  });

export const pullTotalsQueryOptions = () =>
  queryOptions({
    queryKey: ["pull", "totals"],
    queryFn: async (): Promise<Map<string, number>> => {
      const { data, error } = await supabase.rpc("pull_vote_totals");
      if (error) return new Map();
      return new Map((data ?? []).map((t) => [t.entry_id, Number(t.votes)]));
    },
  });

/** Last week's winner, for the homepage this week. */
export const pullWinnerQueryOptions = () =>
  queryOptions({
    queryKey: ["pull", "winner"],
    queryFn: async (): Promise<PullWinner | null> => {
      const { data, error } = await supabase.rpc("pull_of_the_week");
      if (error) return null;
      return data?.[0] ?? null;
    },
  });

// ── Admin ────────────────────────────────────────────────────────────────────────────────────

export const pullEntriesAdminQueryOptions = () =>
  queryOptions({
    queryKey: ["pull", "admin"],
    queryFn: async (): Promise<PullEntryAdmin[]> => {
      const { data, error } = await supabase
        .from("pull_entries")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []).map((e) => ({ ...e, status: e.status as PullStatus }));
    },
  });

/** Copies the photo to public storage and approves (the database puts it in this week). */
export async function approvePull(e: PullEntryAdmin): Promise<void> {
  if (!e.photo) throw new Error("Its photo was deleted (3-month clean-up).");
  const { data: blob, error: e1 } = await supabase.storage.from(SELL_BUCKET).download(e.photo);
  if (e1 || !blob) throw new Error(e1?.message ?? "Couldn't read the photo.");
  const ext = e.photo.split(".").pop() ?? "webp";
  const path = `pull/${e.id}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
  const { error: e2 } = await supabase.storage
    .from(COMMUNITY_BUCKET)
    .upload(path, blob, { contentType: blob.type || "image/webp", upsert: false });
  if (e2) throw new Error(e2.message);
  const { error: e3 } = await supabase
    .from("pull_entries")
    .update({ status: "approved", public_photo: path, approved_at: new Date().toISOString() })
    .eq("id", e.id);
  if (e3) {
    await supabase.storage.from(COMMUNITY_BUCKET).remove([path]);
    throw new Error(e3.message);
  }
}

/** Off the vote: back to pending or rejected, public photo removed. */
export async function hidePull(e: PullEntryAdmin, status: "pending" | "rejected"): Promise<void> {
  const { error } = await supabase
    .from("pull_entries")
    .update({ status, public_photo: null, approved_at: null })
    .eq("id", e.id);
  if (error) throw new Error(error.message);
  if (e.public_photo) await supabase.storage.from(COMMUNITY_BUCKET).remove([e.public_photo]);
}

/** Deletes the entry, its votes, and both copies of the photo. */
export async function deletePull(e: PullEntryAdmin): Promise<void> {
  const { error } = await supabase.from("pull_entries").delete().eq("id", e.id);
  if (error) throw new Error(error.message);
  if (e.photo) await supabase.storage.from(SELL_BUCKET).remove([e.photo]);
  if (e.public_photo) await supabase.storage.from(COMMUNITY_BUCKET).remove([e.public_photo]);
}
