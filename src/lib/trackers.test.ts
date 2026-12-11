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
  parseRate,
  priceWithMarkup,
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
