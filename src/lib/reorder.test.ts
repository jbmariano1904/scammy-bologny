/** Pedido 32: dragging in the admin, on a made-up list (nothing from the real database). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { reorderUpdates, siteOrder, type Orderable } from "./reorder.ts";

type Fake = Orderable & { status: "available" | "sold" | "hidden" };
const fake = (
  id: string,
  sort_order: number,
  status: Fake["status"],
  created_at = "2026-01-01",
) => ({
  id,
  sort_order,
  status,
  created_at,
});

/** The catalogue after applying updates, in the site's order, as ids. */
function after(cards: Fake[], updates: { id: string; sort_order: number }[]) {
  const map = new Map(updates.map((u) => [u.id, u.sort_order]));
  return siteOrder(cards.map((c) => ({ ...c, sort_order: map.get(c.id) ?? c.sort_order }))).map(
    (c) => c.id,
  );
}

const catalogue: Fake[] = [
  fake("A", 10, "available"),
  fake("s1", 20, "sold"),
  fake("B", 30, "available"),
  fake("h1", 40, "hidden"),
  fake("C", 50, "available"),
  fake("s2", 60, "sold"),
  fake("D", 70, "available"),
];
const availableIds = ["A", "B", "C", "D"];

test("visible cards swap their own places; the hidden ones don't move", () => {
  const updates = reorderUpdates(catalogue, availableIds, "D", "A"); // D to the top
  assert.deepEqual(after(catalogue, updates), ["D", "s1", "A", "h1", "B", "s2", "C"]);
  const touched = new Set(updates.map((u) => u.id));
  for (const id of ["s1", "h1", "s2"]) assert.ok(!touched.has(id), `${id} untouched`);
  // The places are the ones the visible cards already had.
  assert.deepEqual(
    updates.map((u) => u.sort_order).sort((x, y) => x - y),
    [10, 30, 50, 70],
  );
});

test("moving down, and the visible order is what was dragged", () => {
  const updates = reorderUpdates(catalogue, availableIds, "A", "C");
  const ids = after(catalogue, updates).filter((id) => availableIds.includes(id));
  assert.deepEqual(ids, ["B", "C", "A", "D"]);
});

test("a filter showing sold cards only moves sold cards", () => {
  const updates = reorderUpdates(catalogue, ["s1", "s2"], "s2", "s1");
  assert.deepEqual(after(catalogue, updates), ["A", "s2", "B", "h1", "C", "s1", "D"]);
  assert.deepEqual(updates.map((u) => u.id).sort(), ["s1", "s2"]);
});

test("no-op: same place, or an id not on screen", () => {
  assert.deepEqual(reorderUpdates(catalogue, availableIds, "B", "B"), []);
  assert.deepEqual(reorderUpdates(catalogue, availableIds, "h1", "A"), []);
});

test("shared values: renumbered in today's site order first, then the move", () => {
  const tied: Fake[] = [
    fake("A", 10, "available", "2026-01-03"),
    fake("B", 10, "available", "2026-01-05"), // newer: the site shows B before A
    fake("h", 10, "hidden", "2026-01-04"),
    fake("C", 20, "available"),
  ];
  // Today's order: B, h, A, C.
  assert.deepEqual(
    siteOrder(tied).map((c) => c.id),
    ["B", "h", "A", "C"],
  );
  // The move lands where it was dragged, and the hidden card keeps its place.
  const visible = ["B", "A", "C"];
  const updates = reorderUpdates(tied, visible, "C", "B"); // C to the top
  assert.deepEqual(after(tied, updates), ["C", "h", "B", "A"]);
  // After it, every value is unique.
  const values = after(tied, updates).map((id) => {
    const u = updates.find((x) => x.id === id);
    return u ? u.sort_order : tied.find((c) => c.id === id)!.sort_order;
  });
  assert.equal(new Set(values).size, values.length);
  // The hidden card keeps its place in the order (second), even though its value changed.
  assert.equal(after(tied, updates).indexOf("h"), 1);
});
