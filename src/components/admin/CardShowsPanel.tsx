import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { ImageUploader } from "@/components/ImageUploader";
import { BadgeSeal } from "@/components/account/CollectorCard";
import { eventsQueryOptions, toBadgeFace, type ShowEvent } from "@/lib/badges";

/**
 * Site content → "Card shows" (Pedido 25): the events, their badge and the offer it unlocks.
 * The offer is the shop's own words — nothing is offered until it's written here. Only one
 * event is active (the one the table gives badges for).
 */
type Draft = Omit<ShowEvent, "id"> & { id?: string };

const blank = (): Draft => ({
  name: "",
  starts_on: "",
  ends_on: "",
  city: null,
  badge_image_url: null,
  offer_text: null,
  offer_expires_on: null,
  active: false,
});

const inputCls =
  "flex h-10 w-full rounded-md border border-border bg-card/40 px-3 text-sm text-foreground focus:border-[var(--neon)] focus:outline-none";
const labelCls =
  "mb-1 block text-[10px] uppercase tracking-[0.4em] text-muted-foreground display-font";

export function CardShowsPanel() {
  const { data: events = [] } = useQuery(eventsQueryOptions());
  const [editing, setEditing] = useState<Draft | null>(null);

  return (
    <div>
      <p className="mb-4 -mt-1.5 text-[11px] leading-[1.7] text-muted-foreground">
        The active show is the one the table gives badges for. An offer appears on a customer&apos;s
        account only once you write it here.
      </p>
      <ul className="mb-3 grid gap-2">
        {events.map((e) => (
          <li key={e.id} className="flex items-center gap-3 rounded-md border border-border p-3">
            <span className="h-10 w-10 shrink-0">
              <BadgeSeal badge={toBadgeFace(e)} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-foreground">
                {e.name}
                {e.active && (
                  <span className="ml-2 text-[10px] uppercase tracking-[0.2em] text-neon">
                    Active
                  </span>
                )}
              </span>
              <span className="font-mono block text-xs text-muted-foreground">
                {e.starts_on} → {e.ends_on}
                {e.city ? ` · ${e.city}` : ""}
              </span>
            </span>
            <button type="button" className="admin-btn-ghost" onClick={() => setEditing({ ...e })}>
              Edit
            </button>
          </li>
        ))}
      </ul>
      {!editing && (
        <button type="button" className="admin-btn-ghost" onClick={() => setEditing(blank())}>
          <Plus className="h-4 w-4" /> New card show
        </button>
      )}
      {editing && <EventForm draft={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

function EventForm({ draft: initial, onClose }: { draft: Draft; onClose: () => void }) {
  const qc = useQueryClient();
  const [d, setD] = useState<Draft>(initial);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const set = (patch: Partial<Draft>) => setD((x) => ({ ...x, ...patch }));

  const problem = !d.name.trim()
    ? "Give it a name."
    : !d.starts_on || !d.ends_on
      ? "Add both dates."
      : d.ends_on < d.starts_on
        ? "It can't end before it starts."
        : d.badge_image_url && !/^https:\/\//.test(d.badge_image_url)
          ? "The badge image has to be an https:// address."
          : null;

  const save = async () => {
    if (problem) return toast.error(problem);
    setBusy(true);
    const row = {
      name: d.name.trim(),
      starts_on: d.starts_on,
      ends_on: d.ends_on,
      city: d.city?.trim() || null,
      badge_image_url: d.badge_image_url || null,
      offer_text: d.offer_text?.trim() || null,
      offer_expires_on: d.offer_expires_on || null,
      active: d.active,
    };
    // One active show at a time: switch the others off first.
    if (row.active) {
      const off = supabase.from("events").update({ active: false }).eq("active", true);
      const { error } = await (d.id ? off.neq("id", d.id) : off);
      if (error) {
        setBusy(false);
        return toast.error(error.message);
      }
    }
    const { error } = d.id
      ? await supabase.from("events").update(row).eq("id", d.id)
      : await supabase.from("events").insert(row);
    setBusy(false);
    if (error) return toast.error(error.message);
    await qc.invalidateQueries({ queryKey: ["events"] });
    toast.success("Card show saved");
    onClose();
  };

  const remove = async () => {
    if (!d.id) return onClose();
    setBusy(true);
    const { error } = await supabase.from("events").delete().eq("id", d.id);
    setBusy(false);
    if (error) return toast.error(error.message);
    await qc.invalidateQueries({ queryKey: ["events"] });
    toast.success("Card show deleted");
    onClose();
  };

  return (
    <div className="mt-3 grid gap-3 rounded-lg border border-border p-4">
      <label>
        <span className={labelCls}>Name</span>
        <input
          className={inputCls}
          value={d.name}
          maxLength={60}
          onChange={(e) => set({ name: e.target.value })}
        />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label>
          <span className={labelCls}>Starts</span>
          <input
            type="date"
            className={inputCls}
            value={d.starts_on}
            onChange={(e) => set({ starts_on: e.target.value })}
          />
        </label>
        <label>
          <span className={labelCls}>Ends</span>
          <input
            type="date"
            className={inputCls}
            value={d.ends_on}
            onChange={(e) => set({ ends_on: e.target.value })}
          />
        </label>
      </div>
      <label>
        <span className={labelCls}>City (optional)</span>
        <input
          className={inputCls}
          value={d.city ?? ""}
          maxLength={60}
          onChange={(e) => set({ city: e.target.value })}
        />
      </label>
      <div>
        <span className={labelCls}>Badge (round PNG, cropped square)</span>
        <div className="flex items-start gap-3">
          <span className="mt-1 h-14 w-14 shrink-0">
            <BadgeSeal
              badge={toBadgeFace({
                id: "preview",
                name: d.name || "Card show",
                starts_on: d.starts_on || "2026-01-01",
                badge_image_url: d.badge_image_url,
              })}
            />
          </span>
          <div className="min-w-0 flex-1">
            <ImageUploader
              badge
              value={d.badge_image_url ?? ""}
              onChange={(url) => set({ badge_image_url: url || null })}
            />
          </div>
        </div>
        <p className="mt-1 text-[11px] text-muted-foreground">
          No image: the site draws a red seal with the short name and the month.
        </p>
      </div>
      <label>
        <span className={labelCls}>Offer this badge unlocks (optional)</span>
        <input
          className={inputCls}
          value={d.offer_text ?? ""}
          maxLength={120}
          placeholder="Leave empty for no offer"
          onChange={(e) => set({ offer_text: e.target.value })}
        />
      </label>
      <label>
        <span className={labelCls}>Offer ends (optional)</span>
        <input
          type="date"
          className={inputCls}
          value={d.offer_expires_on ?? ""}
          onChange={(e) => set({ offer_expires_on: e.target.value })}
        />
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={d.active}
          onChange={(e) => set({ active: e.target.checked })}
        />
        Active — the table gives this badge
      </label>
      {confirmDelete ? (
        <div
          className="rounded-md border border-[oklch(0.58_0.24_25/0.45)] p-3 text-sm"
          role="alertdialog"
          aria-label="Confirm deleting the card show"
        >
          <p>Deleting it takes its badge off every collector&apos;s card, with its offer. Sure?</p>
          <div className="mt-3 flex gap-2">
            <button type="button" className="admin-btn" disabled={busy} onClick={remove}>
              Yes, delete it
            </button>
            <button
              type="button"
              className="admin-btn-ghost"
              onClick={() => setConfirmDelete(false)}
            >
              Keep it
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <button type="button" className="admin-btn" disabled={busy} onClick={save}>
            {busy ? "Saving…" : "Save card show"}
          </button>
          <button type="button" className="admin-btn-ghost" onClick={onClose}>
            Cancel
          </button>
          {d.id && (
            <button
              type="button"
              className="admin-btn-ghost"
              onClick={() => setConfirmDelete(true)}
            >
              Delete
            </button>
          )}
        </div>
      )}
    </div>
  );
}
