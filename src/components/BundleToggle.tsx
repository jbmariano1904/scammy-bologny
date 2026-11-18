import { Check, Plus } from "lucide-react";
import { canBundle, toggleInBundle, useBundle } from "@/lib/bundle";
import type { Card } from "@/lib/cards";

/**
 * "Add to bundle". `tile` is the small round button laid over a grid tile (it sits next to the
 * tile's link, never inside it); otherwise it's the full button on the card page.
 */
export function BundleToggle({
  card,
  tile,
  corner = "tr",
}: {
  card: Card;
  tile?: boolean;
  /** Which corner of the tile image: top-right (default), top-left, or top-right below an icon. */
  corner?: "tr" | "tl" | "tr2";
}) {
  const ids = useBundle();
  if (!canBundle(card)) return null;
  const inBundle = ids.includes(card.id);
  const label = inBundle ? "Remove from bundle" : "Add to bundle";

  if (tile) {
    return (
      <button
        type="button"
        className={`bundle-toggle ${corner}${inBundle ? " on" : ""}`}
        aria-pressed={inBundle}
        aria-label={label}
        title={label}
        onClick={() => toggleInBundle(card.id)}
      >
        {inBundle ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
      </button>
    );
  }
  return (
    <button
      type="button"
      className={`act${inBundle ? " on" : ""}`}
      aria-pressed={inBundle}
      onClick={() => toggleInBundle(card.id)}
    >
      {inBundle ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
      {inBundle ? "In your bundle" : "Add to bundle"}
    </button>
  );
}
