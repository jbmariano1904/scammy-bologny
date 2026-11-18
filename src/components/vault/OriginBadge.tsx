import { badgeToneClasses } from "@/lib/cards";

/**
 * Where a card in a collector's vault comes from (Pedido 19). Same red, two intensities, as every
 * badge on the site: a card bought from us is "Scammy certified" (`hit`); one from the
 * collector's own collection is "From my collection" (`common`) and never gets the seal.
 */
export function OriginBadge({ kind }: { kind: "certified" | "collection" }) {
  return (
    <span
      className={`inline-flex items-center px-2 py-1 rounded border text-[10px] font-bold uppercase tracking-wider ${
        badgeToneClasses[kind === "certified" ? "hit" : "common"]
      }`}
    >
      {kind === "certified" ? "Scammy certified" : "From my collection"}
    </span>
  );
}
