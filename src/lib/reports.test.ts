import { test } from "node:test";
import assert from "node:assert/strict";
import { buildReport, parseRange, rangeForPreset, inRange } from "./reports";
import type { FullOrder } from "./ledger";

const NOW = new Date(2026, 6, 15, 12, 0, 0); // 15 July 2026

function order(overrides: {
  id: string;
  customerId: string;
  customerName: string;
  orderedAt: Date;
  status?: "PENDING" | "DELIVERED" | "CANCELLED";
  items: [string, number, number][];
  productIds?: Record<string, string>;
  jarWeightOz?: number;
  payments?: [number, string, Date][];
}) {
  return {
    id: overrides.id,
    customerId: overrides.customerId,
    customer: { id: overrides.customerId, name: overrides.customerName },
    status: overrides.status ?? "DELIVERED",
    orderedAt: overrides.orderedAt,
    items: overrides.items.map(([name, quantity, unitPrice]) => ({
      name,
      productId: overrides.productIds?.[name] ?? name,
      varietyId: overrides.productIds?.[name] ?? name,
      jarWeightOz: overrides.jarWeightOz ?? 16,
      quantity,
      unitPrice,
    })),
    payments: (overrides.payments ?? []).map(([amount, method, paidAt]) => ({ amount, method, paidAt })),
  } as unknown as FullOrder;
}

test("this month covers the first of the month through today", () => {
  const range = rangeForPreset("this-month", NOW);
  assert.equal(range.from.getMonth(), 6);
  assert.equal(range.from.getDate(), 1);
  assert.ok(inRange(new Date(2026, 6, 2), range));
  assert.ok(!inRange(new Date(2026, 5, 30), range));
});

test("last month covers the whole previous month and nothing after", () => {
  const range = rangeForPreset("last-month", NOW);
  assert.ok(inRange(new Date(2026, 5, 1), range));
  assert.ok(inRange(new Date(2026, 5, 30), range));
  assert.ok(!inRange(new Date(2026, 6, 1), range));
});

test("explicit dates win over the preset and include both endpoints", () => {
  const range = parseRange("2026-03-01", "2026-03-31", "this-month", NOW);
  assert.ok(inRange(new Date(2026, 2, 1, 0, 30), range));
  assert.ok(inRange(new Date(2026, 2, 31, 23, 30), range));
  assert.ok(!inRange(new Date(2026, 3, 1), range));
});

test("a half-filled custom range falls back to the preset", () => {
  const range = parseRange("2026-03-01", undefined, "this-year", NOW);
  assert.equal(range.from.getMonth(), 0);
});

test("totals only count orders placed inside the range", () => {
  const orders = [
    order({
      id: "a",
      customerId: "c1",
      customerName: "Grace",
      orderedAt: new Date(2026, 6, 5),
      items: [["Napa 32oz", 2, 2500]],
    }),
    order({
      id: "b",
      customerId: "c2",
      customerName: "Dae",
      orderedAt: new Date(2026, 4, 5), // May — outside
      items: [["Napa 32oz", 10, 2500]],
    }),
  ];

  const report = buildReport(orders, [], rangeForPreset("this-month", NOW));
  assert.equal(report.orderCount, 1);
  assert.equal(report.jars, 2);
  assert.equal(report.billed, 5000);
  assert.equal(report.people.length, 1);
  assert.equal(report.people[0].name, "Grace");
});

test("cancelled orders are excluded from the totals", () => {
  const report = buildReport(
    [
      order({
        id: "a",
        customerId: "c1",
        customerName: "Grace",
        orderedAt: new Date(2026, 6, 5),
        status: "CANCELLED",
        items: [["Napa", 4, 2500]],
      }),
    ],
    [],
    rangeForPreset("this-month", NOW),
  );
  assert.equal(report.orderCount, 0);
  assert.equal(report.billed, 0);
});

test("collections count payments made in the range, even on older orders", () => {
  const orders = [
    order({
      id: "b",
      customerId: "c2",
      customerName: "Dae",
      orderedAt: new Date(2026, 4, 5), // order is outside the range
      items: [["Napa", 4, 2500]],
      payments: [[10000, "BANK_TRANSFER", new Date(2026, 6, 9)]], // payment is inside
    }),
  ];

  const report = buildReport(orders, [], rangeForPreset("this-month", NOW));
  assert.equal(report.orderCount, 0, "the order itself is out of range");
  assert.equal(report.collected, 10000, "but the money arrived this month");
  assert.equal(report.methods[0].label, "Bank Transfer");
});

test("product rows aggregate quantity and revenue across orders", () => {
  const orders = [
    order({
      id: "a",
      customerId: "c1",
      customerName: "Grace",
      orderedAt: new Date(2026, 6, 2),
      items: [["Napa", 2, 2500], ["Radish", 1, 1600]],
    }),
    order({
      id: "b",
      customerId: "c2",
      customerName: "Dae",
      orderedAt: new Date(2026, 6, 3),
      items: [["Napa", 3, 2500]],
    }),
  ];

  const report = buildReport(orders, [], rangeForPreset("this-month", NOW));
  assert.equal(report.products[0].name, "Napa");
  assert.equal(report.products[0].quantity, 5);
  assert.equal(report.products[0].revenue, 12500);
  assert.equal(report.jars, 6);
});

test("batches are counted only when made inside the range", () => {
  const batches = [
    { madeOn: new Date(2026, 6, 4), yields: [{ varietyId: "p1", weightOz: 192 }], costs: [] },
    { madeOn: new Date(2026, 3, 4), yields: [{ varietyId: "p1", weightOz: 1584 }], costs: [] },
  ];
  const report = buildReport([], batches, rangeForPreset("this-month", NOW));
  assert.equal(report.batchCount, 1);
  assert.equal(report.weightMade, 12 * 16);
});

test("profit subtracts the cost of the jars sold from what was billed", () => {
  const orders = [
    order({
      id: "a",
      customerId: "c1",
      customerName: "Grace",
      orderedAt: new Date(2026, 6, 5),
      items: [["Napa", 4, 2500]], // billed $100
    }),
  ];
  // 20 jars cooked for $40 => $2.00 a jar, so 4 jars cost $8.
  const batches = [
    { madeOn: new Date(2026, 5, 1), yields: [{ varietyId: "Napa", weightOz: 320 }], costs: [{ amount: 4000 }] },
  ];

  const report = buildReport(orders, batches, rangeForPreset("this-month", NOW));
  assert.equal(report.billed, 10000);
  assert.equal(report.cogs, 800);
  assert.equal(report.profit, 9200);
  assert.equal(report.marginPct, 92);
  assert.equal(report.uncostedJars, 0);
  assert.equal(report.products[0].cost, 800);
  assert.equal(report.products[0].profit, 9200);
});

test("costs from an earlier period still price jars sold now", () => {
  const orders = [
    order({
      id: "a",
      customerId: "c1",
      customerName: "Grace",
      orderedAt: new Date(2026, 6, 5),
      items: [["Napa", 1, 2500]],
    }),
  ];
  const batches = [
    // Cooked back in April, sold in July.
    { madeOn: new Date(2026, 3, 1), yields: [{ varietyId: "Napa", weightOz: 160 }], costs: [{ amount: 5000 }] },
  ];

  const report = buildReport(orders, batches, rangeForPreset("this-month", NOW));
  assert.equal(report.batchSpend, 0, "the spend happened in April");
  assert.equal(report.cogs, 500, "but the jar still cost $5 to make");
  assert.equal(report.profit, 2000);
});

test("jars with no recorded cost are counted so the margin is not trusted blindly", () => {
  const orders = [
    order({
      id: "a",
      customerId: "c1",
      customerName: "Grace",
      orderedAt: new Date(2026, 6, 5),
      items: [["Radish", 3, 1600]],
    }),
  ];

  const report = buildReport(orders, [], rangeForPreset("this-month", NOW));
  assert.equal(report.cogs, 0);
  assert.equal(report.uncostedJars, 3);
  assert.equal(report.profit, report.billed, "profit equals revenue only because cost is unknown");
});

test("batch spend counts every cost line of batches made in the period", () => {
  const batches = [
    {
      madeOn: new Date(2026, 6, 4),
      yields: [{ varietyId: "Napa", weightOz: 160 }],
      costs: [{ amount: 3000 }, { amount: 1500 }],
    },
  ];
  const report = buildReport([], batches, rangeForPreset("this-month", NOW));
  assert.equal(report.batchSpend, 4500);
});

test("jars set aside are reported with their cost, not folded into margin", () => {
  const orders = [
    order({
      id: "a",
      customerId: "c1",
      customerName: "Grace",
      orderedAt: new Date(2026, 6, 5),
      items: [["Napa", 2, 2500]],
    }),
  ];
  // 20 jars cooked for $40 => $2.00 each. 3 were kept or given away.
  const batches = [
    {
      madeOn: new Date(2026, 6, 1),
      yields: [{ varietyId: "Napa", weightOz: 320 }],
      costs: [{ amount: 4000 }],
      allocations: [
        { varietyId: "Napa", quantity: 3, jarWeightOz: 16, wentOutOn: new Date(2026, 6, 2) },
      ],
    },
  ];

  const report = buildReport(orders, batches, rangeForPreset("this-month", NOW));
  assert.equal(report.setAsideJars, 3);
  assert.equal(report.setAsideCost, 600, "3 jars at $2.00");
  assert.equal(report.cogs, 400, "only the 2 jars sold");
  assert.equal(report.profit, 4600, "margin measures what was sold");
});

test("a batch with nothing set aside reports zero rather than nothing", () => {
  const report = buildReport(
    [],
    [{ madeOn: new Date(2026, 6, 4), yields: [{ varietyId: "p1", weightOz: 160 }], costs: [] }],
    rangeForPreset("this-month", NOW),
  );
  assert.equal(report.setAsideJars, 0);
  assert.equal(report.setAsideCost, 0);
});

test("jars set aside from an out-of-range batch are not counted this period", () => {
  const report = buildReport(
    [],
    [
      {
        madeOn: new Date(2026, 3, 4),
        yields: [{ varietyId: "p1", weightOz: 160 }],
        costs: [{ amount: 2000 }],
        allocations: [
          { varietyId: "p1", quantity: 5, jarWeightOz: 16, wentOutOn: new Date(2026, 3, 5) },
        ],
      },
    ],
    rangeForPreset("this-month", NOW),
  );
  assert.equal(report.setAsideJars, 0);
});

test("a jar is counted in the period it left, not the one its batch was cooked", () => {
  const batches = [
    {
      madeOn: new Date(2026, 3, 4), // cooked in April
      yields: [{ varietyId: "Napa", weightOz: 320 }],
      costs: [{ amount: 4000 }],
      allocations: [
        { varietyId: "Napa", quantity: 2, jarWeightOz: 16, wentOutOn: new Date(2026, 6, 8) },
        { varietyId: "Napa", quantity: 5, jarWeightOz: 16, wentOutOn: new Date(2026, 3, 9) },
      ],
    },
  ];
  const report = buildReport([], batches, rangeForPreset("this-month", NOW));
  assert.equal(report.setAsideJars, 2, "only the two given away in July");
  assert.equal(report.setAsideCost, 400, "2 jars at $2.00");
});

test("a jar still to be handed over has left in no period at all", () => {
  const batch = {
    madeOn: new Date(2026, 6, 4),
    yields: [{ varietyId: "Napa", weightOz: 160 }],
    costs: [{ amount: 2000 }],
    allocations: [{ varietyId: "Napa", quantity: 3, jarWeightOz: 16, wentOutOn: null }],
  };

  // Not this month, even though its batch was cooked this month...
  assert.equal(buildReport([], [batch], rangeForPreset("this-month", NOW)).setAsideJars, 0);
  // ...and not in all of time either. It has not gone anywhere yet.
  assert.equal(buildReport([], [batch], rangeForPreset("all", NOW)).setAsideJars, 0);
  assert.equal(buildReport([], [batch], rangeForPreset("all", NOW)).setAsideCost, 0);
});

test("what was taken off orders is out of billed and reported on its own", () => {
  const base = order({
    id: "o1",
    customerId: "c1",
    customerName: "Grace Kim",
    orderedAt: new Date(2026, 6, 2),
    items: [["Napa 16 oz", 12, 2500]],
    payments: [[27500, "CASH", new Date(2026, 6, 3)]],
  });
  const reduced = { ...base, reductionTtd: 2500, reductionReason: "one jar chipped" } as typeof base;

  const report = buildReport([reduced], [], rangeForPreset("this-month", NOW));

  assert.equal(report.billed, 27500);
  assert.equal(report.reductions, 2500);
  assert.equal(report.outstanding, 0);
  assert.equal(report.people[0].billed, 27500);
  // The per-product table still reads at the prices on the lines.
  assert.equal(report.products[0].revenue, 30000);
});
