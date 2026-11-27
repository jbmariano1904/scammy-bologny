/**
 * Pedido 32: the admin card search. The real cards' searchable fields, read once (read-only)
 * into .test-fixtures/pedido32/cards.json, outside git; without that file those cases skip.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { adminHaystack, matchesAll, normalise, queryWords } from "./cardSearch.ts";

const FIXTURE = ".test-fixtures/pedido32/cards.json";
const have = existsSync(FIXTURE);
type Row = Parameters<typeof adminHaystack>[0] & { id: string };
const cards: Row[] = have ? JSON.parse(readFileSync(FIXTURE, "utf8")) : [];
const find = (q: string) => cards.filter((c) => matchesAll(adminHaystack(c), queryWords(q)));

test("normalise: case, accents and spaces", () => {
  assert.equal(normalise("  Dí   MARÍA "), "di maria");
  assert.equal(normalise("Aktürkoglu"), "akturkoglu");
  assert.equal(normalise("Eusébio"), "eusebio");
  assert.deepEqual(queryWords("  "), []);
  assert.deepEqual(queryWords("Prestianni  Arrivals"), ["prestianni", "arrivals"]);
});

test("every word, in any field and any order", () => {
  const card = {
    title: "Gianluca Prestianni - 24/25 Topps Finest - Arrivals",
    player: "Gianluca Prestianni ",
    players: null,
    team: "SL Benfica",
    teams: null,
    collection: "24/25 Topps Finest",
    card_number: "05/25",
    slug: "gianluca-prestianni-24-25-topps-finest-arrivals",
    certification_number: "SC-2411",
  } as unknown as Row; // players and teams come back null from the table
  const h = adminHaystack(card);
  assert.ok(matchesAll(h, queryWords("arrivals prestianni")));
  assert.ok(matchesAll(h, queryWords("benfica 05/25")));
  assert.ok(matchesAll(h, queryWords("sc-2411")));
  assert.ok(!matchesAll(h, queryWords("prestianni black")));
});

test('"di maria" finds every Dí Maria card (at least 11)', { skip: !have }, () => {
  const all = cards.filter((c) => normalise(c.title).includes("di maria"));
  assert.ok(all.length >= 11, `${all.length} in the fixture`);
  const found = find("di maria");
  for (const c of all) assert.ok(found.includes(c), c.title);
});

test('"akturkoglu" finds Aktürkoglu', { skip: !have }, () => {
  const found = find("akturkoglu");
  assert.ok(found.length >= 2);
  assert.ok(found.every((c) => normalise(c.title).includes("akturkoglu")));
});

test('"02/10" finds the cards numbered 02/10', { skip: !have }, () => {
  const numbered = cards.filter((c) => c.card_number === "02/10");
  assert.ok(numbered.length >= 1);
  const found = find("02/10");
  for (const c of numbered) assert.ok(found.includes(c), c.title);
});

test(
  '"prestianni arrivals" finds the Finest Arrivals, not the other Prestiannis',
  { skip: !have },
  () => {
    const found = find("prestianni arrivals");
    assert.ok(found.length >= 1);
    for (const c of found) assert.ok(/arrivals/i.test(c.title) || /arrivals/.test(c.slug), c.title);
    const prestiannis = find("prestianni");
    assert.ok(prestiannis.length > found.length, "the word narrows it down");
  },
);
