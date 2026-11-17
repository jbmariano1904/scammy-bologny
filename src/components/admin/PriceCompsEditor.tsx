import { Plus, Trash2 } from "lucide-react";
import { MAX_PRICE_COMPS, type PriceComp } from "@/lib/cards";

/**
 * Comparable sales behind a card's price ("Why this price" on the card page). Rows can sit half
 * filled while typing; on save only the complete ones are kept (date, description, price).
 */
export function PriceCompsEditor({
  comps,
  onChange,
}: {
  comps: PriceComp[];
  onChange: (comps: PriceComp[]) => void;
}) {
  const update = (i: number, patch: Partial<PriceComp>) =>
    onChange(comps.map((c, j) => (j === i ? { ...c, ...patch } : c)));

  return (
    <div className="space-y-3 border-t border-border pt-4">
      <div>
        <span className="block text-xs uppercase tracking-[0.4em] text-muted-foreground display-font mb-1.5">
          Comparable sales
        </span>
        <span className="block text-[11px] text-muted-foreground">
          Real sales only, typed in by hand. The card page shows "Why this price" once there are 2
          or more; up to {MAX_PRICE_COMPS}. Not shown on sold or NFS cards.
        </span>
      </div>

      {comps.map((c, i) => (
        <div
          key={i}
          className="grid grid-cols-2 gap-2 sm:grid-cols-[150px_1fr_110px] sm:items-center"
        >
          <input
            type="date"
            aria-label="Sale date"
            value={c.date}
            onChange={(e) => update(i, { date: e.target.value })}
            className="admin-input"
          />
          <input
            aria-label="Sale description"
            placeholder="Marbleized Auto 07/25"
            maxLength={80}
            value={c.label}
            onChange={(e) => update(i, { label: e.target.value })}
            className="admin-input"
          />
          <input
            type="number"
            min={0}
            step="0.01"
            aria-label="Price in euros"
            placeholder="€"
            value={c.price || ""}
            onChange={(e) => update(i, { price: Number(e.target.value) })}
            className="admin-input"
          />
          <input
            aria-label="Where it sold"
            placeholder="eBay"
            maxLength={40}
            value={c.where}
            onChange={(e) => update(i, { where: e.target.value })}
            className="admin-input"
          />
          <input
            type="url"
            aria-label="Link (optional)"
            placeholder="https://… (optional)"
            value={c.url ?? ""}
            onChange={(e) => update(i, { url: e.target.value || null })}
            className="admin-input"
          />
          <button
            type="button"
            aria-label="Remove sale"
            onClick={() => onChange(comps.filter((_, j) => j !== i))}
            className="justify-self-start rounded-md border border-border p-2.5 text-muted-foreground hover:border-destructive hover:text-destructive"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      ))}

      {comps.length < MAX_PRICE_COMPS && (
        <button
          type="button"
          onClick={() =>
            onChange([...comps, { date: "", label: "", where: "", price: 0, url: null }])
          }
          className="inline-flex items-center gap-2 rounded-md border border-border px-3 py-2 text-sm hover:border-[var(--neon)] hover:text-neon"
        >
          <Plus className="h-4 w-4" /> Add sale
        </button>
      )}
    </div>
  );
}
