/**
 * Pedido 29: `node --test` (Node 24 runs TypeScript as is), with sharp — already in
 * node_modules — to decode. The scans are the owner's originals in .test-fixtures/pedido29/
 * (outside git); without them those cases are skipped.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import sharp from "sharp";
import { findOpaqueBox, trimLabel, type Box, type ReadRect } from "./photoTrim.ts";

const FIXTURES = ".test-fixtures/pedido29";
const SCANS = ["IMG_2412.png", "IMG_2422.png", "IMG_2436.png"].map((f) => `${FIXTURES}/${f}`);
const haveScans = SCANS.every((f) => existsSync(f));

type Raw = { data: Buffer; width: number; height: number };

async function raw(input: sharp.Sharp): Promise<Raw> {
  const { data, info } = await input.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}

const reader =
  ({ data, width }: Raw): ReadRect =>
  (x, y, w, h) => {
    const out = new Uint8Array(w * h * 4);
    for (let r = 0; r < h; r++)
      out.set(data.subarray(((y + r) * width + x) * 4, ((y + r) * width + x + w) * 4), r * w * 4);
    return out;
  };

/** Every pixel, the slow way: what findOpaqueBox must match (before its guards). */
function bruteBox({ data, width, height }: Raw): Box | null {
  let x0 = width, y0 = height, x1 = -1, y1 = -1; // prettier-ignore
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++)
      if (data[(y * width + x) * 4 + 3] >= 250) {
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
      }
  return x1 < 0 ? null : { x: x0, y: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 };
}

function measure(img: Raw) {
  const warnings: string[] = [];
  const box = findOpaqueBox(img.width, img.height, reader(img), (m) => warnings.push(m));
  return { box, warnings };
}

const scan = (f: string) => raw(sharp(f));
/** The opaque card alone, as a "photo without a margin". */
const cardOnly = (f: string) =>
  raw(sharp(f).extract({ left: 12, top: 12, width: 900, height: 1260 }));

test(
  "scan: the card is 900x1260 from (12, 12), same as checking every pixel",
  { skip: !haveScans },
  async () => {
    for (const f of SCANS) {
      const img = await scan(f);
      const { box, warnings } = measure(img);
      assert.deepEqual(box, { x: 12, y: 12, width: 900, height: 1260 }, f);
      assert.deepEqual(box, bruteBox(img), f);
      assert.deepEqual(warnings, []);
      assert.equal(trimLabel(box!, img.width, img.height), "12 px");
    }
  },
);

test("photo without a margin: null", { skip: !haveScans }, async () => {
  const { box, warnings } = measure(await cardOnly(SCANS[0]));
  assert.equal(box, null);
  assert.deepEqual(warnings, []);
});

test("card with an opaque black border: null, nothing cut", { skip: !haveScans }, async () => {
  // The margin made opaque black, like a Chrome Black's real border.
  const img = await raw(sharp(SCANS[1]).flatten({ background: "#000" }));
  assert.equal(measure(img).box, null);
  // And a real black border inside a transparent margin: the black stays in the box.
  const framed = await raw(
    sharp(await sharp(SCANS[1]).flatten({ background: "#000" }).png().toBuffer()).extend({
      top: 12,
      bottom: 12,
      left: 12,
      right: 12,
      background: { r: 0, g: 0, b: 0, alpha: 0 }, // prettier-ignore
    }),
  );
  assert.deepEqual(measure(framed).box, { x: 12, y: 12, width: 924, height: 1284 });
});

test("JPEG: null", { skip: !haveScans }, async () => {
  const jpeg = await sharp(SCANS[2]).jpeg().toBuffer();
  assert.equal(measure(await raw(sharp(jpeg))).box, null);
});

test("almost fully transparent PNG: null with a warning", async () => {
  const empty = {
    width: 924,
    height: 1284,
    channels: 4 as const,
    background: { r: 0, g: 0, b: 0, alpha: 0 },
  };
  const speck = await sharp({
    create: { width: 100, height: 100, channels: 4, background: "#fff" },
  })
    .png()
    .toBuffer();
  // A small opaque patch: under half the photo.
  const small = await raw(
    sharp({ create: empty }).composite([{ input: speck, left: 400, top: 500 }]),
  );
  let r = measure(small);
  assert.equal(r.box, null);
  assert.equal(r.warnings.length, 1);
  // Two specks in opposite corners: a big box that is mostly empty.
  const dot = await sharp({ create: { width: 4, height: 4, channels: 4, background: "#fff" } })
    .png()
    .toBuffer();
  const corners = await raw(
    sharp({ create: empty }).composite([
      { input: dot, left: 20, top: 20 },
      { input: dot, left: 900, top: 1260 },
    ]),
  );
  r = measure(corners);
  assert.equal(r.box, null);
  assert.equal(r.warnings.length, 1);
  // Nothing opaque at all.
  r = measure(await raw(sharp({ create: empty })));
  assert.equal(r.box, null);
  assert.equal(r.warnings.length, 1);
});

test(
  "rounded corners: the box is the card's rectangle, corners kept",
  { skip: !haveScans },
  async () => {
    const mask = Buffer.from(
      '<svg width="900" height="1260"><rect width="900" height="1260" rx="36" ry="36" fill="#fff"/></svg>',
    );
    const card = await sharp(SCANS[0])
      .extract({ left: 12, top: 12, width: 900, height: 1260 })
      .png()
      .toBuffer();
    const rounded = await sharp(card)
      .composite([{ input: mask, blend: "dest-in" }])
      .png()
      .toBuffer();
    const img = await raw(
      sharp(rounded).extend({
        top: 12,
        bottom: 12,
        left: 12,
        right: 12,
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      }),
    );
    // The corner itself really is transparent now.
    assert.ok(img.data[(12 * img.width + 12) * 4 + 3] < 250);
    const { box } = measure(img);
    assert.deepEqual(box, { x: 12, y: 12, width: 900, height: 1260 });
    assert.deepEqual(box, bruteBox(img));
  },
);

test("uneven margin: exact, and the label shows the range", { skip: !haveScans }, async () => {
  const img = await raw(
    sharp(await sharp(SCANS[0]).png().toBuffer()).extend({
      top: 40,
      left: 3,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    }),
  );
  const { box } = measure(img);
  assert.deepEqual(box, bruteBox(img));
  assert.deepEqual(box, { x: 15, y: 52, width: 900, height: 1260 });
  assert.equal(trimLabel(box!, img.width, img.height), "12–52 px");
});
