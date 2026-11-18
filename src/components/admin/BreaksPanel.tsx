import { useState } from "react";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2, Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useSiteSettings } from "@/lib/siteSettings";
import { requestsQueryOptions } from "@/lib/requests";
import {
  BREAK_STATUSES,
  SPOT_STATUSES,
  adminBreaksQueryOptions,
  parseSpotList,
  type BreakRow,
  type BreakStatus,
  type SpotRow,
  type SpotStatus,
} from "@/lib/breaks";

const small = "rounded border border-border px-3 py-1.5 text-xs";

async function must<T extends { error: { message: string } | null }>(p: PromiseLike<T>) {
  const r = await p;
  if (r.error) throw new Error(r.error.message);
  return r;
}

/**
 * The break room: create breaks, add spots one by one or paste a list, and move each spot
 * along — reservations come in as "requested"; confirm them (taken) or free them.
 */
export function BreaksPanel() {
  const qc = useQueryClient();
  const { shop } = useSiteSettings();
  const { data } = useSuspenseQuery(adminBreaksQueryOptions());
  const [draft, setDraft] = useState({ title: "", product: "" });
  const [busy, setBusy] = useState(false);

  const create = async () => {
    if (!draft.title.trim()) return toast.error("Give the break a title.");
    setBusy(true);
    try {
      await must(
        supabase
          .from("breaks")
          .insert({ title: draft.title.trim(), product: draft.product.trim() || null }),
      );
      setDraft({ title: "", product: "" });
      await qc.invalidateQueries({ queryKey: ["breaks"] });
      toast.success("Break created as a draft");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't create it.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {!shop.breaks_enabled && (
        <p className="surface-glass rounded-lg p-4 text-xs leading-[1.7] text-muted-foreground">
          Breaks are switched off (Site content → Breaks): /breaks doesn&apos;t exist for visitors
          and nothing here is public. You can prepare breaks in the meantime.
        </p>
      )}
      <div className="surface-glass rounded-lg p-4">
        <p className="mb-2 text-xs uppercase tracking-[0.4em] text-muted-foreground display-font">
          New break
        </p>
        <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
          <input
            aria-label="Break title"
            placeholder="Title, e.g. Break 001"
            maxLength={120}
            className="admin-input"
            value={draft.title}
            onChange={(e) => setDraft({ ...draft, title: e.target.value })}
          />
          <input
            aria-label="Product"
            placeholder="Product, e.g. Topps Chrome UCC hobby box"
            maxLength={200}
            className="admin-input"
            value={draft.product}
            onChange={(e) => setDraft({ ...draft, product: e.target.value })}
          />
          <button type="button" className="admin-btn" disabled={busy} onClick={create}>
            <Plus className="h-4 w-4" /> Create
          </button>
        </div>
      </div>
      {data.breaks.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted-foreground">No breaks yet.</p>
      ) : (
        data.breaks.map((b) => (
          <BreakCard key={b.id} b={b} spots={data.spots.filter((s) => s.break_id === b.id)} />
        ))
      )}
    </div>
  );
}

function BreakCard({ b, spots }: { b: BreakRow; spots: SpotRow[] }) {
  const qc = useQueryClient();
  const { data: requests = [] } = useQuery(requestsQueryOptions());
  const reqById = new Map(requests.map((r) => [r.id, r]));
  const [f, setF] = useState({
    title: b.title,
    product: b.product ?? "",
    description: b.description ?? "",
    live_url: b.live_url ?? "",
  });
  const [spot, setSpot] = useState({ name: "", price: "" });
  const [paste, setPaste] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const run = async (what: () => Promise<unknown>, done: string) => {
    setBusy(true);
    try {
      await what();
      await qc.invalidateQueries({ queryKey: ["breaks"] });
      toast.success(done);
      return true;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Something went wrong.");
      return false;
    } finally {
      setBusy(false);
    }
  };
  const nextSort = () => Math.max(0, ...spots.map((s) => s.sort)) + 1;
  const addSpots = (rows: { name: string; price: number }[]) =>
    must(
      supabase
        .from("break_spots")
        .insert(rows.map((r, i) => ({ break_id: b.id, ...r, sort: nextSort() + i }))),
    );
  const setStatus = (s: SpotRow, status: SpotStatus) =>
    run(
      () =>
        must(
          supabase
            .from("break_spots")
            .update(status === "available" ? { status, request_id: null } : { status })
            .eq("id", s.id),
        ),
      status === "taken" ? "Confirmed" : status === "available" ? "Freed" : "On hold",
    );
  const taken = spots.filter((s) => s.status === "taken").length;
  const held = spots.filter((s) => s.status === "requested").length;

  return (
    <section className="surface-glass rounded-lg p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="font-semibold break-words">{b.title}</p>
        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          Status
          <select
            className="admin-input py-1"
            value={b.status}
            disabled={busy}
            onChange={(e) =>
              run(
                () =>
                  must(
                    supabase
                      .from("breaks")
                      .update({ status: e.target.value as BreakStatus })
                      .eq("id", b.id),
                  ),
                "Status saved",
              )
            }
          >
            {BREAK_STATUSES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
      </div>
      <p className="mt-1 font-mono text-[11px] text-muted-foreground">
        {spots.length} spots · {taken} taken · {held} on hold · {spots.length - taken - held}{" "}
        available. Only one open or full break shows on /breaks — the newest.
      </p>

      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <input
          aria-label="Title"
          className="admin-input"
          maxLength={120}
          value={f.title}
          onChange={(e) => setF({ ...f, title: e.target.value })}
        />
        <input
          aria-label="Product"
          placeholder="Product"
          className="admin-input"
          maxLength={200}
          value={f.product}
          onChange={(e) => setF({ ...f, product: e.target.value })}
        />
        <textarea
          aria-label="Description"
          placeholder="Description (optional)"
          rows={2}
          maxLength={2000}
          className="admin-input sm:col-span-2"
          value={f.description}
          onChange={(e) => setF({ ...f, description: e.target.value })}
        />
        <input
          aria-label="Live link"
          placeholder="Live link, https://… (shown only once the break is full)"
          className="admin-input sm:col-span-2"
          value={f.live_url}
          onChange={(e) => setF({ ...f, live_url: e.target.value })}
        />
      </div>
      <button
        type="button"
        className={`${small} mt-2 hover:border-[var(--neon)]`}
        disabled={busy}
        onClick={() => {
          const url = f.live_url.trim();
          if (url && !/^https:\/\/\S+$/.test(url))
            return toast.error("The live link must start with https://");
          if (!f.title.trim()) return toast.error("The break needs a title.");
          run(
            () =>
              must(
                supabase
                  .from("breaks")
                  .update({
                    title: f.title.trim(),
                    product: f.product.trim() || null,
                    description: f.description.trim() || null,
                    live_url: url || null,
                  })
                  .eq("id", b.id),
              ),
            "Saved",
          );
        }}
      >
        Save details
      </button>

      {spots.length > 0 && (
        <ul className="mt-4 divide-y divide-border text-sm">
          {spots.map((s) => {
            const r = s.request_id ? reqById.get(s.request_id) : undefined;
            return (
              <li key={s.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
                <span
                  className={`min-w-0 flex-1 break-words ${s.status === "taken" ? "line-through text-muted-foreground" : ""}`}
                >
                  {s.name}
                </span>
                <span className="font-mono">€{s.price}</span>
                <select
                  aria-label={`Status of ${s.name}`}
                  className="admin-input py-1 text-xs"
                  value={s.status}
                  disabled={busy}
                  onChange={(e) => setStatus(s, e.target.value as SpotStatus)}
                >
                  {SPOT_STATUSES.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
                {s.status === "requested" && (
                  <>
                    <button
                      type="button"
                      className={`${small} hover:border-[var(--neon)]`}
                      disabled={busy}
                      onClick={() => setStatus(s, "taken")}
                    >
                      Confirm
                    </button>
                    <button
                      type="button"
                      className={`${small} hover:border-destructive hover:text-destructive`}
                      disabled={busy}
                      onClick={() => setStatus(s, "available")}
                    >
                      Free
                    </button>
                  </>
                )}
                {r && (
                  <span className="w-full break-all font-mono text-[11px] text-muted-foreground">
                    {r.name} · {r.email}
                  </span>
                )}
                {s.status === "available" && (
                  <button
                    type="button"
                    className="text-xs text-muted-foreground hover:text-destructive"
                    disabled={busy}
                    onClick={() =>
                      run(
                        () => must(supabase.from("break_spots").delete().eq("id", s.id)),
                        "Spot removed",
                      )
                    }
                  >
                    Remove
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <div className="mt-4 grid gap-2 sm:grid-cols-[minmax(0,1fr)_110px_auto]">
        <input
          aria-label="Spot name"
          placeholder="Spot, e.g. SL Benfica"
          maxLength={60}
          className="admin-input"
          value={spot.name}
          onChange={(e) => setSpot({ ...spot, name: e.target.value })}
        />
        <input
          aria-label="Spot price"
          inputMode="decimal"
          placeholder="€"
          className="admin-input font-mono"
          value={spot.price}
          onChange={(e) => setSpot({ ...spot, price: e.target.value })}
        />
        <button
          type="button"
          className="admin-btn"
          disabled={busy}
          onClick={async () => {
            const price = Number(spot.price.replace(",", "."));
            if (!spot.name.trim() || !spot.price.trim() || !(price >= 0))
              return toast.error("A spot needs a name and a price.");
            if (await run(() => addSpots([{ name: spot.name.trim(), price }]), "Spot added"))
              setSpot({ name: "", price: "" });
          }}
        >
          <Plus className="h-4 w-4" /> Add spot
        </button>
      </div>
      <div className="mt-2">
        <textarea
          aria-label="Paste a list of spots"
          rows={3}
          placeholder={"Or paste a list, one per line:\nSL Benfica, 25\nFC Porto - 30"}
          className="admin-input w-full"
          value={paste}
          onChange={(e) => setPaste(e.target.value)}
        />
        <button
          type="button"
          className={`${small} mt-2 hover:border-[var(--neon)]`}
          disabled={busy || !paste.trim()}
          onClick={async () => {
            const rows = parseSpotList(paste);
            const lines = paste.split(/\r?\n/).filter((l) => l.trim()).length;
            if (rows.length === 0) return toast.error("No lines with a name and a price.");
            if (
              await run(
                () => addSpots(rows),
                `${rows.length} spot${rows.length === 1 ? "" : "s"} added${
                  rows.length < lines ? ` · ${lines - rows.length} line(s) skipped` : ""
                }`,
              )
            )
              setPaste("");
          }}
        >
          {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : "Add the list"}
        </button>
      </div>

      <div className="mt-4 flex justify-end">
        {confirmDelete ? (
          <span className="flex flex-wrap items-center gap-2 text-xs">
            Delete this break and all its spots? Requests stay in Requests.
            <button
              type="button"
              disabled={busy}
              className="rounded border border-destructive px-3 py-1.5 text-destructive"
              onClick={() =>
                run(() => must(supabase.from("breaks").delete().eq("id", b.id)), "Break deleted")
              }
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
            className="text-xs text-muted-foreground hover:text-destructive"
            onClick={() => setConfirmDelete(true)}
          >
            Delete break
          </button>
        )}
      </div>
    </section>
  );
}
