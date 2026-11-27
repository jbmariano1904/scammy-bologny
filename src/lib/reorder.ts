/**
 * Dragging a card in the admin list (Pedido 32): the cards on show swap, among themselves, the
 * sort_order values they already have in the whole catalogue, so the ones a filter hides keep
 * their place. If two cards share a value, the catalogue is first renumbered 10, 20, 30… in the
 * order the site shows today (sort_order, then newest first), which keeps that order and makes
 * every place unique. Plain functions, no imports: tested with `node --test`.
 */

export type Orderable = { id: string; sort_order: number; created_at?: string | null };

/** The site's own order (cardsQueryOptions): sort_order, then the newest first. */
export function siteOrder<T extends Orderable>(cards: T[]): T[] {
  return [...cards].sort(
    (a, b) => a.sort_order - b.sort_order || (b.created_at ?? "").localeCompare(a.created_at ?? ""),
  );
}

/**
 * The sort_order updates for moving `activeId` to where `overId` is among `visibleIds` (the
 * list on screen, in its order). Only cards whose value changes are returned; none for a no-op.
 */
export function reorderUpdates<T extends Orderable>(
  catalogue: T[],
  visibleIds: string[],
  activeId: string,
  overId: string,
): { id: string; sort_order: number }[] {
  const from = visibleIds.indexOf(activeId);
  const to = visibleIds.indexOf(overId);
  if (from === -1 || to === -1 || from === to) return [];

  const ordered = siteOrder(catalogue);
  const value = new Map(ordered.map((c) => [c.id, c.sort_order]));
  const unique = new Set(value.values()).size === ordered.length;
  if (!unique) ordered.forEach((c, i) => value.set(c.id, (i + 1) * 10));

  // The places the visible cards hold now, top to bottom, handed out in the new order.
  const visible = new Set(visibleIds);
  const slots = ordered.filter((c) => visible.has(c.id)).map((c) => value.get(c.id)!);
  const moved = [...visibleIds];
  moved.splice(to, 0, ...moved.splice(from, 1));
  moved.forEach((id, i) => value.set(id, slots[i]));

  return catalogue
    .filter((c) => value.get(c.id) !== c.sort_order)
    .map((c) => ({ id: c.id, sort_order: value.get(c.id)! }));
}
