import type { Card } from "@/lib/cards";

/** Where the price and the buy button would be, on a card that already sold: "Sold" and when. */
export function SoldState({ card }: { card: Pick<Card, "status" | "sold_at"> }) {
  if (card.status !== "sold") return null;
  const when = card.sold_at
    ? new Date(card.sold_at).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      })
    : null;
  return (
    <p className="sold-state font-mono">
      <b className="display-font">Sold</b>
      {when && <span>{when}</span>}
    </p>
  );
}
