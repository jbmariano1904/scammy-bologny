import { availableCards, type Card } from "@/lib/cards";

/**
 * What the box-opening animation shows (Pedido 21). Shared by the box page and the admin preview,
 * so the preview is exactly what the page draws.
 */
export const PACK_COUNT = 9;

/** "2024 Topps Total Football" -> "TOPPS", for the outlined mark on the box face. */
export function boxMark(card: Pick<Card, "collection" | "subcategory">): string {
  const source = (card.collection || card.subcategory || "").replace(/\d+([/-]\d+)?/g, " ");
  const word = source.split(/\s+/).find((w) => w.length > 3);
  return (word || "SEALED").toUpperCase().slice(0, 10);
}

/** The chase pieces of a box: the most expensive cards we have from the same set, up to 6. */
export function boxChase(all: Card[], box: Pick<Card, "id" | "collection">): Card[] {
  if (!box.collection) return [];
  return availableCards(all)
    .filter((c) => c.id !== box.id && c.collection === box.collection)
    .sort((a, b) => b.price - a.price)
    .slice(0, 6);
}

/**
 * What comes out of the box, first match wins:
 *  1. "pack"     — the pack image, on every pack;
 *  2. "chase"    — the box's chase cards (their main photo), repeated in order to fill 9;
 *  3. "front"    — a darkened crop of the middle of the box front, so they look like the box;
 *  4. "gradient" — the dark gradient, as before.
 */
export type PackKind = "pack" | "chase" | "front" | "gradient";

export function packFaces(
  box: Pick<Card, "box_pack_image" | "box_front_image">,
  chase: Pick<Card, "image_url">[],
): { kind: PackKind; images: (string | null)[] } {
  const fill = (urls: string[]) =>
    Array.from({ length: PACK_COUNT }, (_, i) => urls[i % urls.length]);
  if (box.box_pack_image) return { kind: "pack", images: fill([box.box_pack_image]) };
  const chaseUrls = chase.map((c) => c.image_url).filter(Boolean);
  if (chaseUrls.length) return { kind: "chase", images: fill(chaseUrls) };
  if (box.box_front_image) return { kind: "front", images: fill([box.box_front_image]) };
  return { kind: "gradient", images: Array.from({ length: PACK_COUNT }, () => null) };
}

/** The transform of pack i when the packs are `fanT` (0–1) of the way out — same as the page. */
export function packTransform(i: number, fanT: number): string {
  const off = i - (PACK_COUNT - 1) / 2;
  return (
    `translate(calc(-50% + ${off * fanT * 30}px), ${-fanT * 36 - Math.abs(off) * fanT * 3}px) ` +
    `rotate(${off * fanT * 7}deg) scale(${0.7 + fanT * 0.3})`
  );
}

/** The lid's transform when it's `openT` (0–1) open — same as the page. */
export const lidTransform = (openT: number) =>
  `translateY(${-openT * 86}%) rotateX(${-openT * 58}deg)`;
