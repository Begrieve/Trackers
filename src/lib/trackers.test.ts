import { test } from "node:test";
import assert from "node:assert/strict";
import {
  formatRate,
  formatTtd,
  formatUsd,
  isEarned,
  landedCost,
  marginOf,
  markupOf,
  apportion,
  parseRate,
  priceWithMarkup,
  purchaseCosts,
  resaleValue,
  RATE_SCALE,
  stockLeft,
  usdToTtd,
} from "./trackers";

const RATE = 6.8 * RATE_SCALE; // 6.80 TTD to the US dollar

test("a rate reads in and back out unchanged", () => {
  assert.equal(parseRate("6.80"), 68000);
  assert.equal(parseRate("6.8"), 68000);
  assert.equal(parseRate(" 6.7543 "), 67543);
  assert.equal(formatRate(68000), "6.80");
  assert.equal(formatRate(67543), "6.7543");
  assert.equal(formatRate(70000), "7.00");
});

test("a rate that cannot be read is refused, not guessed at", () => {
  assert.throws(() => parseRate(""));
  assert.throws(() => parseRate("0"));
  assert.throws(() => parseRate("-6.8"));
  assert.throws(() => parseRate("six eighty"));
});

test("converting dollars is rounded to the cent, not left fractional", () => {
  assert.equal(usdToTtd(10000, RATE), 68000, "US$100 at 6.80 is TT$680");
  assert.equal(usdToTtd(333, RATE), 2264, "US$3.33 at 6.80 is TT$22.644, to the cent");
});

test("landed cost carries the freight and the duty, spread across the units", () => {
  // 10 units at US$25, US$40 to ship the lot, TT$150 duty here, at 6.80.
  const landed = landedCost({
    quantity: 10,
    unitCostUsd: 2500,
    shippingUsd: 4000,
    dutyTtd: 15000,
    rate: RATE,
  });

  assert.equal(landed.goodsUsd, 25000, "US$250 of goods");
  assert.equal(landed.paidUsd, 29000, "US$290 left the account");
  assert.equal(landed.totalTtd, 212200, "TT$1,972 converted, plus TT$150 duty");
  assert.equal(landed.unitTtd, 21220, "TT$212.20 a unit");
});

test("without freight or duty a unit costs exactly the converted price", () => {
  const landed = landedCost({
    quantity: 4,
    unitCostUsd: 2500,
    shippingUsd: 0,
    dutyTtd: 0,
    rate: RATE,
  });
  assert.equal(landed.unitTtd, usdToTtd(2500, RATE));
  assert.equal(landed.unitTtd, 17000);
});

test("shipping makes each unit dearer, which is the whole point of counting it", () => {
  const base = { quantity: 10, unitCostUsd: 2500, dutyTtd: 0, rate: RATE };
  const free = landedCost({ ...base, shippingUsd: 0 });
  const shipped = landedCost({ ...base, shippingUsd: 4000 });

  assert.equal(free.unitTtd, 17000);
  assert.equal(shipped.unitTtd, 19720, "US$4 of freight a unit, at 6.80");
  assert.ok(shipped.unitTtd > free.unitTtd);
});

test("a purchase of nothing costs nothing a unit rather than dividing by zero", () => {
  const landed = landedCost({
    quantity: 0,
    unitCostUsd: 2500,
    shippingUsd: 4000,
    dutyTtd: 0,
    rate: RATE,
  });
  assert.equal(landed.unitTtd, 0);
  assert.ok(Number.isFinite(landed.unitTtd));
});

test("the mark-up starts at 30% and goes on the landed cost, not the supplier price", () => {
  assert.equal(priceWithMarkup(21220, 30), 27586, "TT$212.20 plus 30% is TT$275.86");
  assert.equal(priceWithMarkup(10000, 0), 10000, "no mark-up is cost price");
  assert.equal(priceWithMarkup(10000, 50), 15000);
});

test("the mark-up a price represents can be read back off it", () => {
  assert.equal(markupOf(21220, 27586), 30);
  assert.equal(markupOf(10000, 12500), 25);
  assert.equal(markupOf(10000, 9000), -10, "selling under cost is a negative mark-up");
  assert.equal(markupOf(0, 5000), null, "nothing to measure against");
});

test("margin is what was billed less what those units cost", () => {
  const m = marginOf([
    { quantity: 2, unitPriceTtd: 27586, unitCostTtd: 21220 },
    { quantity: 1, unitPriceTtd: 30000, unitCostTtd: 21220 },
  ]);
  assert.equal(m.revenue, 85172);
  assert.equal(m.cost, 63660);
  assert.equal(m.profit, 21512);
  assert.equal(m.marginPct, 25.3);
});

test("nothing sold is no margin rather than a margin of zero", () => {
  assert.equal(marginOf([]).marginPct, null);
  assert.equal(marginOf([]).profit, 0);
});

test("profit is earned only once it has gone out and been paid for", () => {
  const items = [{ quantity: 1, unitPriceTtd: 27586, unitCostTtd: 21220 }];

  assert.equal(
    isEarned({ status: "PENDING", items, payments: [{ amount: 27586 }] }),
    false,
    "paid for, but still in the box",
  );
  assert.equal(
    isEarned({ status: "DELIVERED", items, payments: [] }),
    false,
    "handed over, but that is a debt, not a profit",
  );
  assert.equal(
    isEarned({ status: "DELIVERED", items, payments: [{ amount: 20000 }] }),
    false,
    "part paid is not paid",
  );
  assert.equal(
    isEarned({ status: "DELIVERED", items, payments: [{ amount: 27586 }] }),
    true,
  );
  assert.equal(
    isEarned({ status: "DELIVERED", items, payments: [{ amount: 30000 }] }),
    true,
    "overpaid still counts as paid",
  );
  assert.equal(
    isEarned({ status: "CANCELLED", items, payments: [{ amount: 27586 }] }),
    false,
  );
});

test("an empty order has earned nothing, however it is marked", () => {
  assert.equal(isEarned({ status: "DELIVERED", items: [], payments: [] }), false);
});

test("stock is what came in less what went out, ignoring cancelled orders", () => {
  const bought = [{ quantity: 10 }, { quantity: 5 }];
  const sold = [
    { quantity: 3, status: "DELIVERED" },
    { quantity: 2, status: "PENDING" },
    { quantity: 4, status: "CANCELLED" },
  ];
  assert.equal(stockLeft(bought, sold), 10, "15 in, 5 genuinely out");
});

test("an order not yet delivered still holds its units off the shelf", () => {
  assert.equal(stockLeft([{ quantity: 1 }], [{ quantity: 1, status: "PENDING" }]), 0);
});

test("the two currencies are never printed as though they were one", () => {
  assert.equal(formatUsd(2500), "US$25.00");
  assert.equal(formatTtd(27586), "TT$275.86");
  assert.equal(formatTtd(100000), "TT$1,000.00");
});

// ── A whole vendor order ──────────────────────────────────────────────────

test("apportioning never loses or invents a cent", () => {
  assert.deepEqual(apportion(100, [1, 1, 1]), [34, 33, 33], "the odd cent goes somewhere");
  assert.equal(apportion(100, [1, 1, 1]).reduce((a, b) => a + b, 0), 100);
  assert.deepEqual(apportion(1000, [1, 3]), [250, 750]);
  assert.deepEqual(apportion(0, [5, 5]), [0, 0]);
  assert.deepEqual(apportion(7, []), []);

  // a nasty one: thirds of a prime, three ways
  const shares = apportion(10007, [1, 1, 1]);
  assert.equal(shares.reduce((a, b) => a + b, 0), 10007);
});

test("with nothing to weigh by, a total is split as evenly as cents allow", () => {
  assert.deepEqual(apportion(10, [0, 0, 0]), [4, 3, 3]);
  assert.equal(apportion(10, [0, 0, 0]).reduce((a, b) => a + b, 0), 10);
});

test("one order, several devices: shipping and tax spread by what each is worth", () => {
  // 10 wired at US$25 (US$250) and 5 magnetic at US$40 (US$200).
  // US$45 freight, US$22.50 tax, TT$150 duty, at 6.80.
  const costs = purchaseCosts({
    lines: [
      { key: "wired", quantity: 10, unitCostUsd: 2500 },
      { key: "magnetic", quantity: 5, unitCostUsd: 4000 },
    ],
    shippingUsd: 4500,
    taxUsd: 2250,
    dutyTtd: 15000,
    invoiceTotalUsd: null,
    rate: 68000,
  });

  assert.equal(costs.goodsUsd, 45000, "US$450 of goods");
  assert.equal(costs.subtotalUsd, 51750, "plus US$45 freight and US$22.50 tax");
  assert.equal(costs.invoiceUsd, 51750, "nothing overridden");
  assert.equal(costs.adjustmentUsd, 0);
  assert.equal(costs.totalTtd, 366900, "US$517.50 at 6.80 is TT$3,519, plus TT$150 duty");

  const [wired, magnetic] = costs.lines;
  assert.equal(wired.landedTtd + magnetic.landedTtd, costs.totalTtd, "every cent lands somewhere");
  assert.equal(wired.landedTtd, 203833, "250/450 of the total");
  assert.equal(magnetic.landedTtd, 163067, "200/450 of the total");
  assert.equal(wired.unitTtd, 20383);
  assert.equal(magnetic.unitTtd, 32613);
});

test("the dearer line carries more of the freight than the cheaper one", () => {
  const costs = purchaseCosts({
    lines: [
      { key: "cheap", quantity: 1, unitCostUsd: 1000 },
      { key: "dear", quantity: 1, unitCostUsd: 9000 },
    ],
    shippingUsd: 1000,
    taxUsd: 0,
    dutyTtd: 0,
    invoiceTotalUsd: null,
    rate: 10000, // 1.00, to keep the arithmetic readable
  });
  const [cheap, dear] = costs.lines;
  assert.equal(cheap.landedTtd, 1100, "a tenth of US$110");
  assert.equal(dear.landedTtd, 9900);
  assert.equal(cheap.landedTtd + dear.landedTtd, costs.totalTtd);
});

test("a total can be overridden when the vendor charged something extra", () => {
  const base = {
    lines: [{ key: "a", quantity: 2, unitCostUsd: 5000 }],
    shippingUsd: 1000,
    taxUsd: 500,
    dutyTtd: 0,
    rate: 10000,
  };

  const asTyped = purchaseCosts({ ...base, invoiceTotalUsd: null });
  assert.equal(asTyped.subtotalUsd, 11500);
  assert.equal(asTyped.adjustmentUsd, 0);

  // The card was charged US$120 — US$5 of handling nobody itemised.
  const real = purchaseCosts({ ...base, invoiceTotalUsd: 12000 });
  assert.equal(real.subtotalUsd, 11500, "the parts still add to what they add to");
  assert.equal(real.invoiceUsd, 12000, "but this is what was paid");
  assert.equal(real.adjustmentUsd, 500, "and the difference is stated, not hidden");
  assert.equal(real.totalTtd, 12000);
  assert.equal(real.lines[0].unitTtd, 6000, "the extra is in the unit cost");
});

test("an override below the parts is a discount, not an error", () => {
  const costs = purchaseCosts({
    lines: [{ key: "a", quantity: 1, unitCostUsd: 10000 }],
    shippingUsd: 0,
    taxUsd: 0,
    dutyTtd: 0,
    invoiceTotalUsd: 9000,
    rate: 10000,
  });
  assert.equal(costs.adjustmentUsd, -1000);
  assert.equal(costs.lines[0].unitTtd, 9000);
});

test("duty is added after the rate, because it was paid in TT dollars", () => {
  const costs = purchaseCosts({
    lines: [{ key: "a", quantity: 1, unitCostUsd: 10000 }],
    shippingUsd: 0,
    taxUsd: 0,
    dutyTtd: 50000,
    invoiceTotalUsd: null,
    rate: 68000,
  });
  assert.equal(costs.totalTtd, 68000 + 50000, "US$100 at 6.80, plus TT$500 as-is");
});

test("a free shipment still carries its freight, shared by the unit", () => {
  const costs = purchaseCosts({
    lines: [
      { key: "a", quantity: 2, unitCostUsd: 0 },
      { key: "b", quantity: 2, unitCostUsd: 0 },
    ],
    shippingUsd: 2000,
    taxUsd: 0,
    dutyTtd: 0,
    invoiceTotalUsd: null,
    rate: 10000,
  });
  assert.equal(costs.goodsUsd, 0);
  assert.equal(costs.lines[0].landedTtd, 1000);
  assert.equal(costs.lines[1].landedTtd, 1000);
  assert.equal(costs.lines[0].unitTtd, 500);
});

test("an empty order costs nothing rather than dividing by zero", () => {
  const costs = purchaseCosts({
    lines: [],
    shippingUsd: 0,
    taxUsd: 0,
    dutyTtd: 0,
    invoiceTotalUsd: null,
    rate: 68000,
  });
  assert.equal(costs.totalTtd, 0);
  assert.equal(costs.units, 0);
  assert.deepEqual(costs.lines, []);
});

test("a one-line order matches what the single-lot sum always said", () => {
  // The very first example: 10 at US$25, US$40 freight, TT$150 duty, 6.80.
  const old = landedCost({
    quantity: 10,
    unitCostUsd: 2500,
    shippingUsd: 4000,
    dutyTtd: 15000,
    rate: 68000,
  });
  const now = purchaseCosts({
    lines: [{ key: "only", quantity: 10, unitCostUsd: 2500 }],
    shippingUsd: 4000,
    taxUsd: 0,
    dutyTtd: 15000,
    invoiceTotalUsd: null,
    rate: 68000,
  });
  assert.equal(now.totalTtd, old.totalTtd);
  assert.equal(now.lines[0].unitTtd, old.unitTtd);
  assert.equal(now.lines[0].unitTtd, 21220);
});

test("an order's worth, if every device on it sells at its mark-up", () => {
  // The seeded order: 10 wired at TT$203.83 and 30%, 5 magnetic at
  // TT$326.13 and 35%.
  const worth = resaleValue([
    { quantity: 10, unitCostTtd: 20383, markupPct: 30 },
    { quantity: 5, unitCostTtd: 32613, markupPct: 35 },
  ]);

  assert.equal(worth.cost, 20383 * 10 + 32613 * 5, "what the order cost, landed");
  assert.equal(worth.revenue, 26498 * 10 + 44028 * 5, "each at cost plus its own mark-up");
  assert.equal(worth.profit, worth.revenue - worth.cost);
  // 10 × (264.98 − 203.83) = TT$611.50, plus 5 × (440.28 − 326.13) = TT$570.75
  assert.equal(worth.profit, 118225);
  assert.equal(worth.marginPct, 24.4);
});

test("each line keeps its own mark-up rather than one rate for the order", () => {
  const mixed = resaleValue([
    { quantity: 1, unitCostTtd: 10000, markupPct: 30 },
    { quantity: 1, unitCostTtd: 10000, markupPct: 50 },
  ]);
  assert.equal(mixed.revenue, 13000 + 15000);
});

test("a shelf of nothing is worth nothing, with no margin to report", () => {
  const empty = resaleValue([]);
  assert.equal(empty.revenue, 0);
  assert.equal(empty.profit, 0);
  assert.equal(empty.marginPct, null);
});

test("a zero mark-up forecasts cost price and no profit", () => {
  const atCost = resaleValue([{ quantity: 3, unitCostTtd: 5000, markupPct: 0 }]);
  assert.equal(atCost.revenue, 15000);
  assert.equal(atCost.profit, 0);
  assert.equal(atCost.marginPct, 0);
});
