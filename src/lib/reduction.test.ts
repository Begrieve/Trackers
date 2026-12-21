import { test } from "node:test";
import assert from "node:assert/strict";
import { readReduction } from "./reduction";

const read = (amount: string, reason: string, subtotal = 60000) =>
  readReduction({ amount, reason, subtotal });

test("an amount with a reason is taken off", () => {
  const r = read("25.00", " one glass chipped ");
  assert.deepEqual(r, { ok: true, amount: 2500, reason: "one glass chipped" });
});

test("a blank amount puts the full price back, reason and all", () => {
  const r = read("", "one glass chipped");
  assert.deepEqual(r, { ok: true, amount: 0, reason: null });
});

test("an amount with no reason is refused, because a figure alone explains nothing", () => {
  const r = read("25.00", "   ");
  assert.equal(r.ok, false);
  assert.match(r.ok ? "" : r.error, /what it was for/i);
});

test("more off than the order is worth is refused and says what the order is", () => {
  const r = read("700.00", "everything");
  assert.equal(r.ok, false);
  assert.match(r.ok ? "" : r.error, /TT\$600\.00/);
});

test("taking the whole order off is allowed — it can be given away", () => {
  const r = read("600.00", "all of it went wrong");
  assert.deepEqual(r, { ok: true, amount: 60000, reason: "all of it went wrong" });
});

test("a negative is refused rather than quietly charged as an extra", () => {
  const r = read("-25.00", "one glass chipped");
  assert.equal(r.ok, false);
});

test("something that is not an amount is refused", () => {
  assert.equal(read("two dollars", "one glass chipped").ok, false);
});
