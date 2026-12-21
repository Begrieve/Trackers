import { test } from "node:test";
import assert from "node:assert/strict";
import { addAreas, isEarned, marginOf, totalsFor } from "./earnings";

const sold = (quantity: number, price: number, cost: number) => ({
  quantity,
  unitPriceTtd: price,
  unitCostTtd: cost,
});

test("margin is what was billed less what those units cost", () => {
  const m = marginOf([sold(2, 27586, 21220), sold(1, 30000, 21220)]);
  assert.equal(m.revenue, 85172);
  assert.equal(m.cost, 63660);
  assert.equal(m.profit, 21512);
  assert.equal(m.marginPct, 25.3);
});

test("a line that cost nothing is all profit, not an error", () => {
  const m = marginOf([sold(1, 30000, 0)]);
  assert.equal(m.cost, 0);
  assert.equal(m.profit, 30000);
  assert.equal(m.marginPct, 100);
});

test("nothing sold is no margin rather than a margin of zero", () => {
  assert.equal(marginOf([]).marginPct, null);
  assert.equal(marginOf([]).profit, 0);
});

test("profit is earned only once it has gone out and been paid for", () => {
  const items = [sold(1, 27586, 21220)];

  assert.equal(isEarned({ status: "PENDING", items, payments: [{ amount: 27586 }] }), false);
  assert.equal(isEarned({ status: "DELIVERED", items, payments: [] }), false);
  assert.equal(isEarned({ status: "DELIVERED", items, payments: [{ amount: 20000 }] }), false);
  assert.equal(isEarned({ status: "DELIVERED", items, payments: [{ amount: 27586 }] }), true);
  assert.equal(isEarned({ status: "DELIVERED", items, payments: [{ amount: 30000 }] }), true);
  assert.equal(isEarned({ status: "CANCELLED", items, payments: [{ amount: 27586 }] }), false);
});

test("an empty order has earned nothing, however it is marked", () => {
  assert.equal(isEarned({ status: "DELIVERED", items: [], payments: [] }), false);
});

test("an area splits what it earned from what is still only promised", () => {
  const done = { status: "DELIVERED", items: [sold(1, 10000, 4000)], payments: [{ amount: 10000 }] };
  const handedOverUnpaid = { status: "DELIVERED", items: [sold(1, 10000, 4000)], payments: [] };
  const paidNotMade = { status: "PENDING", items: [sold(1, 10000, 4000)], payments: [{ amount: 10000 }] };

  const totals = totalsFor([done, handedOverUnpaid, paidNotMade]);
  assert.equal(totals.earned, 6000, "only the one that is finished");
  assert.equal(totals.pending, 12000, "the other two are promises");
  assert.equal(totals.owed, 10000, "handed over and not paid for");
  assert.equal(totals.prepaid, 10000, "paid for and not handed over");
});

test("a cancelled order counts for nothing in any column", () => {
  const totals = totalsFor([
    { status: "CANCELLED", items: [sold(5, 10000, 4000)], payments: [{ amount: 50000 }] },
  ]);
  assert.deepEqual(totals, { collected: 0, earned: 0, pending: 0, owed: 0, prepaid: 0 });
});

test("an overpayment is owed nothing, not owed a negative", () => {
  const totals = totalsFor([
    { status: "DELIVERED", items: [sold(1, 10000, 4000)], payments: [{ amount: 12000 }] },
  ]);
  assert.equal(totals.owed, 0);
  assert.equal(totals.earned, 6000);
});

test("prepaid never counts more than the order is worth", () => {
  const totals = totalsFor([
    { status: "PENDING", items: [sold(1, 10000, 4000)], payments: [{ amount: 25000 }] },
  ]);
  assert.equal(totals.prepaid, 10000, "the rest is credit, not money against this order");
});

test("areas add up column by column", () => {
  const a = { collected: 1000, earned: 100, pending: 20, owed: 5, prepaid: 1 };
  const b = { collected: 2000, earned: 200, pending: 30, owed: 7, prepaid: 2 };
  const c = { collected: 3000, earned: 300, pending: 40, owed: 9, prepaid: 3 };
  assert.deepEqual(addAreas([a, b, c]), {
    collected: 6000,
    earned: 600,
    pending: 90,
    owed: 21,
    prepaid: 6,
  });
});

test("no areas at all adds up to nothing, rather than nothing at all", () => {
  assert.deepEqual(addAreas([]), { collected: 0, earned: 0, pending: 0, owed: 0, prepaid: 0 });
});

test("a loss-making area drags the total down rather than being ignored", () => {
  const good = { collected: 0, earned: 1000, pending: 0, owed: 0, prepaid: 0 };
  const bad = { collected: 0, earned: -400, pending: 0, owed: 0, prepaid: 0 };
  assert.equal(addAreas([good, bad]).earned, 600);
});

test("collected is every payment taken, whatever stage the order is at", () => {
  const totals = totalsFor([
    // finished: TT$100 taken
    { status: "DELIVERED", items: [sold(1, 10000, 4000)], payments: [{ amount: 10000 }] },
    // handed over, half paid: TT$50 taken
    { status: "DELIVERED", items: [sold(1, 10000, 4000)], payments: [{ amount: 5000 }] },
    // not made yet, deposit down: TT$30 taken
    { status: "PENDING", items: [sold(1, 10000, 4000)], payments: [{ amount: 3000 }] },
  ]);
  assert.equal(totals.collected, 18000, "all of it is money in hand");
  assert.equal(totals.earned, 6000, "only the finished one has been earned");
});

test("money taken on a cancelled order is not counted as collected", () => {
  const totals = totalsFor([
    { status: "CANCELLED", items: [sold(1, 10000, 4000)], payments: [{ amount: 10000 }] },
  ]);
  assert.equal(totals.collected, 0, "the same way the kimchi ledger skips them");
});

test("collected counts an overpayment in full, because the money did arrive", () => {
  const totals = totalsFor([
    { status: "DELIVERED", items: [sold(1, 10000, 4000)], payments: [{ amount: 12000 }] },
  ]);
  assert.equal(totals.collected, 12000);
  assert.equal(totals.prepaid, 0, "but it is not owed back as product");
});

test("an area with nothing in it has collected nothing", () => {
  assert.equal(totalsFor([]).collected, 0);
});

// ── Something taken off the total ─────────────────────────────────────────

test("a reduction comes off the billing, not off the cost of making it", () => {
  // Twelve painted glasses at TT$50, one of them chipped, so TT$25 came off.
  const lines = [sold(12, 5000, 1000)];
  const m = marginOf(lines, 2500);

  assert.equal(m.subtotal, 60000);
  assert.equal(m.reduction, 2500);
  assert.equal(m.revenue, 57500);
  // The blank for the chipped one was still bought and painted.
  assert.equal(m.cost, 12000);
  assert.equal(m.profit, 45500);
  assert.equal(m.marginPct, 79.1);
});

test("no reduction leaves the margin exactly as it was", () => {
  const lines = [sold(12, 5000, 1000)];
  assert.deepEqual(marginOf(lines, 0), marginOf(lines));
});

test("a reduction can never take an order past nothing, or add to it", () => {
  const lines = [sold(1, 5000, 1000)];

  assert.equal(marginOf(lines, 9999999).revenue, 0);
  assert.equal(marginOf(lines, 9999999).reduction, 5000);
  // A negative is money on, not money off, so it is ignored.
  assert.equal(marginOf(lines, -2500).revenue, 5000);
  assert.equal(marginOf(lines, -2500).reduction, 0);
});

test("an order paid down to its reduced total is settled, not short", () => {
  const items = [sold(12, 5000, 1000)];
  const paid = [{ amount: 57500 }];

  // Without the reduction recorded it would read as TT$25 short forever.
  assert.equal(isEarned({ status: "DELIVERED", items, payments: paid }), false);
  assert.equal(
    isEarned({ status: "DELIVERED", items, payments: paid, reductionTtd: 2500 }),
    true,
  );
});

test("an area counts the reduced profit, and only once it is paid", () => {
  const items = [sold(12, 5000, 1000)];

  const settled = totalsFor([
    { status: "DELIVERED", items, payments: [{ amount: 57500 }], reductionTtd: 2500 },
  ]);
  assert.equal(settled.earned, 45500);
  assert.equal(settled.pending, 0);
  assert.equal(settled.owed, 0);
  assert.equal(settled.collected, 57500);

  // The same order with the reduction forgotten: still owed the difference.
  const short = totalsFor([
    { status: "DELIVERED", items, payments: [{ amount: 57500 }] },
  ]);
  assert.equal(short.earned, 0);
  assert.equal(short.pending, 48000);
  assert.equal(short.owed, 2500);
});
