import { test } from "node:test";
import assert from "node:assert/strict";
import { cardBrand } from "./cardBrand.ts";

test("the maker, not the second-to-last word", () => {
  assert.equal(cardBrand("25/26 Topps Los Blancos"), "Topps");
  assert.equal(cardBrand("2025 Topps Leyendas Argentinas"), "Topps");
  assert.equal(cardBrand("24/25 Panini Select FIFA"), "Panini");
  assert.equal(cardBrand("2024 Futera Unique Superstars"), "Futera");
  assert.equal(cardBrand("2022 Leaf Trinity"), "Leaf");
});

test("any case, two-word makers", () => {
  assert.equal(cardBrand("2023 TOPPS chrome"), "Topps");
  assert.equal(cardBrand("1999 upper  deck MVP"), "Upper Deck");
});

test("whole words only", () => {
  assert.equal(cardBrand("Leafy Greens Collection"), "");
  assert.equal(cardBrand("Sagebrush 2020"), "");
  assert.equal(cardBrand("Merlins 98"), "");
});

test("first maker in the name wins", () => {
  assert.equal(cardBrand("Bowman Chrome by Topps"), "Bowman");
  assert.equal(cardBrand("Topps Bowman U21"), "Topps");
});

test("TMG", () => {
  assert.equal(cardBrand("TMG"), "TMG");
  assert.equal(cardBrand("TMG Global Glory"), "TMG");
  assert.equal(cardBrand("tmg"), "TMG");
  assert.equal(cardBrand("TMGX 2024"), "");
});

test("nothing known: no brand", () => {
  assert.equal(cardBrand("2022 FansMall"), "");
  assert.equal(cardBrand(""), "");
  assert.equal(cardBrand(null), "");
  assert.equal(cardBrand(undefined), "");
});
