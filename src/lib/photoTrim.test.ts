/**
 * Pedido 29: `node --test` (Node 24 runs TypeScript as is), with sharp — already in
 * node_modules — to decode. The scans are the owner's originals in .test-fixtures/pedido29/
 * (outside git); without them those cases are skipped.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import sharp from "sharp";
import {
  cleanCard,
  findOpaqueBox,
  trimLabel,
  type Box,
  type Pixels,
  type ReadRect,
} from "./photoTrim.ts";
import { warpPixels, type Quad } from "./cardCrop.ts";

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

/* ---- Pedido 30: scanner bed, shadow and crooked cards ------------------------------------- */

const P30 = ".test-fixtures/pedido30";
const have30 = (f: string) => existsSync(`${P30}/${f}`);

/** The site's own pipeline: the transparent trim (Pedido 29), then cleanCard. */
async function clean(input: sharp.Sharp | string) {
  const img = await raw(typeof input === "string" ? sharp(input) : input);
  const box = findOpaqueBox(img.width, img.height, reader(img), () => undefined);
  const p: Pixels = box
    ? {
        data: reader(img)(box.x, box.y, box.width, box.height),
        width: box.width,
        height: box.height,
      }
    : { data: img.data, width: img.width, height: img.height };
  return { before: p, after: cleanCard(p) };
}

/**
 * Share of the outermost pixels (the rounded corners aside: 10% at each end) that are still
 * background: transparent, or (with `bedMark`) the synthetic bed's exact grey (g = r + 2,
 * b = r + 6): 12 of the scan's 25 776 edge pixels have it, 0.05%.
 */
function edgeLeft({ data, width, height }: Pixels, bedMark = false) {
  let bad = 0;
  let n = 0;
  const at = (x: number, y: number) => {
    const i = (y * width + x) * 4;
    n++;
    if (data[i + 3] < 250) bad++;
    else if (bedMark && data[i + 1] === data[i] + 2 && data[i + 2] === data[i] + 6) bad++;
  };
  for (let x = Math.round(width * 0.1); x < width * 0.9; x++) {
    at(x, 0);
    at(x, height - 1);
  }
  for (let y = Math.round(height * 0.1); y < height * 0.9; y++) {
    at(0, y);
    at(width - 1, y);
  }
  return bad / n;
}

const sameAsBefore = (r: Awaited<ReturnType<typeof clean>>) => {
  assert.equal(r.after.kind, "none");
  assert.equal(r.after.pixels, r.before, "the very same pixels, untouched");
};

test("warpPixels: the identity quad gives the photo back", () => {
  const w = 7;
  const h = 5;
  const src = Uint8ClampedArray.from({ length: w * h * 4 }, (_, i) => (i * 37) % 256);
  const quad = [
    { x: 0, y: 0 },
    { x: w, y: 0 },
    { x: w, y: h },
    { x: 0, y: h },
  ] as Quad;
  assert.deepEqual([...warpPixels(src, w, h, quad, w, h)], [...src]);
});

test(
  "Chrome Black 02/10 (front and back): no change",
  { skip: !have30("chrome-black-0210-front.webp") },
  async () => {
    sameAsBefore(await clean(`${P30}/chrome-black-0210-front.webp`));
    sameAsBefore(await clean(`${P30}/chrome-black-0210-back.webp`));
  },
);

test(
  "Starball (Road to Berlin) front, grey stone design: no change",
  { skip: !have30("starball-road-to-berlin-front.webp") },
  async () => {
    sameAsBefore(await clean(`${P30}/starball-road-to-berlin-front.webp`));
  },
);

test("Black Lazer: no change", { skip: !have30("black-lazer-front.webp") }, async () => {
  sameAsBefore(await clean(`${P30}/black-lazer-front.webp`));
});

test(
  "normal card (Pedri, JPEG): no change",
  { skip: !have30("normal-pedri-front.webp") },
  async () => {
    sameAsBefore(await clean(`${P30}/normal-pedri-front.webp`));
  },
);

test(
  "Pizzi: the shadow lines go, within 1.5% a side",
  { skip: !have30("pizzi-front.webp") },
  async () => {
    const r = await clean(`${P30}/pizzi-front.webp`);
    assert.equal(r.after.kind, "cut");
    const { width: w0, height: h0 } = r.before;
    const { width: w1, height: h1 } = r.after.pixels;
    assert.ok(w1 < w0 || h1 < h0, "something is cut");
    assert.ok(w0 - w1 <= 2 * Math.floor(w0 * 0.015) && h0 - h1 <= 2 * Math.floor(h0 * 0.015));
  },
);

test(
  "crooked scan (Di María Leaf Trinity, transparent wedges): straightened, clean edges",
  { skip: !have30("crooked-dimaria-leaf-front.webp") },
  async () => {
    const r = await clean(`${P30}/crooked-dimaria-leaf-front.webp`);
    assert.equal(r.after.kind, "straighten");
    assert.ok(edgeLeft(r.before) > 0.02, "wedges before");
    assert.ok(edgeLeft(r.after.pixels) < 0.01, `edges after: ${edgeLeft(r.after.pixels)}`);
    const a = r.after.pixels.width / r.after.pixels.height;
    assert.ok(Math.abs(a - 900 / 1260) < 0.01, `proportion ${a}`);
  },
);

test(
  "SL Benfica: the bed isn't a clean line (the card's own grey runs into it), so rescan",
  { skip: !have30("sl-benfica-front.webp") },
  async () => {
    const r = await clean(`${P30}/sl-benfica-front.webp`);
    assert.equal(r.after.kind, "rescan");
    assert.equal(r.after.pixels, r.before, "left as it is");
  },
);

test(
  "missing corner (Amoura First Taste): rescan",
  { skip: !have30("missing-corner-amoura-back.webp") },
  async () => {
    const r = await clean(`${P30}/missing-corner-amoura-back.webp`);
    assert.equal(r.after.kind, "rescan");
  },
);

/** The card of a scan, turned `deg` on a ground (opaque scanner-like grey, or transparent). */
async function turned(deg: number, ground: "bed" | "clear") {
  const card = await sharp(SCANS[0])
    .extract({ left: 12, top: 12, width: 900, height: 1260 })
    .png()
    .toBuffer();
  const rot = await sharp(card)
    .rotate(deg, { background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();
  const m = await sharp(rot).metadata();
  // The scanner app's crop: just around the turned card, 8 px to spare on each side.
  const W = m.width! + 16;
  const H = m.height! + 16;
  const crop = await sharp(rot)
    .extend({ top: 8, bottom: 8, left: 8, right: 8, background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();
  if (ground === "clear") return sharp(crop);
  // Grainy dark grey like the SL Benfica scan's bed: L ~40-70, no colour to speak of.
  const noise = Buffer.alloc(W * H * 4);
  for (let i = 0; i < W * H; i++) {
    const v = 38 + ((i * 2654435761) >>> 27);
    noise[i * 4] = v;
    noise[i * 4 + 1] = v + 2;
    noise[i * 4 + 2] = v + 6;
    noise[i * 4 + 3] = 255;
  }
  return sharp(noise, { raw: { width: W, height: H, channels: 4 } }).composite([{ input: crop }]);
}

test(
  "card turned 1° on a grey scanner bed: straightened by about 1°, no bed left",
  { skip: !haveScans },
  async () => {
    const r = await clean(await turned(1, "bed"));
    assert.equal(r.after.kind, "straighten", r.after.reason);
    assert.ok(Math.abs(Math.abs(r.after.angle!) - 1) < 0.15, `angle ${r.after.angle}`);
    assert.ok(edgeLeft(r.before, true) > 0.3, "bed before");
    assert.ok(
      edgeLeft(r.after.pixels, true) < 0.01,
      `edges after: ${edgeLeft(r.after.pixels, true)}`,
    );
  },
);

test(
  "card turned 1° on transparency: straightened, no transparent edge left",
  { skip: !haveScans },
  async () => {
    const r = await clean(await turned(-1, "clear"));
    assert.equal(r.after.kind, "straighten", r.after.reason);
    assert.ok(Math.abs(Math.abs(r.after.angle!) - 1) < 0.15, `angle ${r.after.angle}`);
    assert.ok(edgeLeft(r.after.pixels) < 0.01, `edges after: ${edgeLeft(r.after.pixels)}`);
  },
);

test("card turned 4°: over the limit, rescan", { skip: !haveScans }, async () => {
  const r = await clean(await turned(4, "bed"));
  assert.equal(r.after.kind, "rescan", `${r.after.kind} ${r.after.angle ?? ""}`);
});

test(
  "crooked with part of the outline beyond the photo (Álvarez Museum): turned, no empty wedges",
  { skip: !have30("turned-alvarez-museum-front.webp") },
  async () => {
    const r = await clean(`${P30}/turned-alvarez-museum-front.webp`);
    assert.equal(r.after.kind, "straighten", r.after.reason);
    let clear = 0;
    for (let i = 3; i < r.after.pixels.data.length; i += 4)
      if (r.after.pixels.data[i] < 250) clear++;
    assert.equal(clear, 0, "no transparent pixel anywhere");
    const { width: w0, height: h0 } = r.before;
    assert.ok(w0 - r.after.pixels.width <= 2 * Math.floor(w0 * 0.015) + 2);
    assert.ok(h0 - r.after.pixels.height <= 2 * Math.floor(h0 * 0.015) + 2);
  },
);
