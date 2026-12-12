import { test } from "node:test";
import assert from "node:assert/strict";
import { bulletsOf, compare, formatSpecs, parseSpecs, sizedImage } from "./specs";

test("a spec is a label and a value, split on the first colon", () => {
  assert.deepEqual(parseSpecs("Battery: Rechargeable, up to 12 months"), [
    { label: "Battery", value: "Rechargeable, up to 12 months" },
  ]);
});

test("a colon inside the value is left alone", () => {
  assert.deepEqual(parseSpecs("Note: works with: both networks"), [
    { label: "Note", value: "works with: both networks" },
  ]);
});

test("a line without a colon is kept as a plain feature, not discarded", () => {
  assert.deepEqual(parseSpecs("Waterproof"), [{ label: "", value: "Waterproof" }]);
});

test("blank lines and stray spacing are ignored", () => {
  assert.deepEqual(parseSpecs("  Battery:  AA  \n\n\n  Range: 500 ft  "), [
    { label: "Battery", value: "AA" },
    { label: "Range", value: "500 ft" },
  ]);
});

test("nothing in, nothing out", () => {
  assert.deepEqual(parseSpecs(""), []);
  assert.deepEqual(parseSpecs(null), []);
  assert.deepEqual(parseSpecs(undefined), []);
});

test("specs survive a trip out of the box and back in", () => {
  const text = "Battery: AA\nWaterproof\nRange: 500 ft";
  assert.equal(formatSpecs(parseSpecs(text)), text);
});

test("the table's rows are every label used, in the order first met", () => {
  const rows = compare([
    { specs: parseSpecs("Battery: Rechargeable\nRange: 500 ft") },
    { specs: parseSpecs("Range: 300 ft\nSiren: 130 dB") },
  ]);
  assert.deepEqual(
    rows.map((r) => r.label),
    ["Battery", "Range", "Siren"],
    "the first product leads; the second adds its extras underneath",
  );
});

test("a product silent on a row says nothing rather than nothing-at-all", () => {
  const rows = compare([
    { specs: parseSpecs("Battery: Rechargeable") },
    { specs: parseSpecs("Siren: 130 dB") },
  ]);
  const battery = rows.find((r) => r.label === "Battery")!;
  assert.deepEqual(battery.cells, ["Rechargeable", null]);
  const siren = rows.find((r) => r.label === "Siren")!;
  assert.deepEqual(siren.cells, [null, "130 dB"]);
});

test("every row has one cell per product, so the columns cannot slip", () => {
  const products = [
    { specs: parseSpecs("A: 1") },
    { specs: parseSpecs("B: 2") },
    { specs: parseSpecs("C: 3") },
  ];
  for (const row of compare(products)) assert.equal(row.cells.length, 3);
});

test("unlabelled features stay out of the comparison table", () => {
  const rows = compare([{ specs: parseSpecs("Waterproof\nBattery: AA") }]);
  assert.deepEqual(
    rows.map((r) => r.label),
    ["Battery"],
    "a tick against Waterproof would invent a claim the others never made",
  );
});

test("the plain features are available on their own for a bullet list", () => {
  const specs = parseSpecs("Battery: AA\nWaterproof\nDrop tested");
  assert.deepEqual(bulletsOf(specs), ["Waterproof", "Drop tested"]);
});

test("comparing nothing is an empty table, not a crash", () => {
  assert.deepEqual(compare([]), []);
  assert.deepEqual(compare([{ specs: [] }]), []);
});

test("a Shopify photo is asked for at the size it will be shown", () => {
  assert.equal(
    sizedImage("https://cdn.shopify.com/s/files/1/x/photo.png?v=123", 600),
    "https://cdn.shopify.com/s/files/1/x/photo.png?v=123&width=600",
  );
  assert.equal(
    sizedImage("https://cdn.shopify.com/s/files/1/x/photo.png", 600),
    "https://cdn.shopify.com/s/files/1/x/photo.png?width=600",
  );
});

test("a width already asked for is not asked for twice", () => {
  const once = "https://cdn.shopify.com/s/files/1/x/photo.png?width=300";
  assert.equal(sizedImage(once, 600), once);
});

test("anybody else's image is left exactly as it was given", () => {
  assert.equal(sizedImage("https://example.com/photo.png", 600), "https://example.com/photo.png");
  assert.equal(sizedImage("https://notcdn.shopify.com.evil.test/x.png", 600), "https://notcdn.shopify.com.evil.test/x.png");
  assert.equal(sizedImage(null, 600), null);
  assert.equal(sizedImage("", 600), null);
});
