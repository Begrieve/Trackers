import { test } from "node:test";
import assert from "node:assert/strict";
import { buildOrderEmail, mailtoHref, toMakeLines } from "./order-email";

const NAPA = "v-napa";
const RADISH = "v-radish";
const names = { [NAPA]: "Napa cabbage kimchi", [RADISH]: "Radish kimchi" };

function order(over: Partial<Parameters<typeof buildOrderEmail>[0]> = {}) {
  return {
    id: "o1",
    status: "PENDING" as const,
    orderedAt: new Date(2026, 10, 28),
    dueAt: null,
    notes: null,
    customer: { name: "Grace Kim", phone: null },
    items: [
      { name: "Napa cabbage kimchi — 32 oz", quantity: 2, unitPrice: 2500, jarWeightOz: 32, varietyId: NAPA },
      { name: "Napa cabbage kimchi — 16 oz", quantity: 3, unitPrice: 1500, jarWeightOz: 16, varietyId: NAPA },
    ],
    payments: [],
    ...over,
  };
}

test("jars of one kimchi add up to a single weight to make", () => {
  assert.deepEqual(toMakeLines(order().items, names), ["7 lb of Napa cabbage kimchi"]);
});

test("different kimchis are listed apart", () => {
  const items = [
    { name: "Napa 16 oz", quantity: 1, unitPrice: 1500, jarWeightOz: 16, varietyId: NAPA },
    { name: "Radish 16 oz", quantity: 2, unitPrice: 1600, jarWeightOz: 16, varietyId: RADISH },
  ];
  assert.deepEqual(toMakeLines(items, names), ["1 lb of Napa cabbage kimchi", "2 lb of Radish kimchi"]);
});

test("a line with no kimchi type behind it is left out rather than guessed at", () => {
  const items = [{ name: "Mystery jar", quantity: 4, unitPrice: 100, jarWeightOz: 16, varietyId: null }];
  assert.deepEqual(toMakeLines(items, names), []);
});

test("the subject says who and how many, so it reads in a notification", () => {
  assert.equal(
    buildOrderEmail(order(), { varietyNames: names }).subject,
    "🥬 Kimchi order — Grace Kim — 5 jars",
  );
});

test("one jar is not 1 jars", () => {
  const one = order({
    items: [{ name: "Napa 16 oz", quantity: 1, unitPrice: 1500, jarWeightOz: 16, varietyId: NAPA }],
  });
  assert.match(buildOrderEmail(one, { varietyNames: names }).subject, /1 jar$/);
});

test("an unpaid order says what to collect at the door", () => {
  assert.match(buildOrderEmail(order(), { varietyNames: names }).body, /\$95\.00 to collect on delivery\./);
});

test("a prepaid order says to collect nothing", () => {
  const paid = order({ payments: [{ amount: 9500 }] });
  assert.match(buildOrderEmail(paid, { varietyNames: names }).body, /Paid in full — TT\$95\.00\. Nothing to collect\./);
});

test("a part-paid order shows both halves, so neither is a surprise", () => {
  const part = order({ payments: [{ amount: 3000 }] });
  assert.match(part.payments.length ? buildOrderEmail(part, { varietyNames: names }).body : "", /TT\$30\.00 of TT\$95\.00 paid — TT\$65\.00 still to collect\./);
});

test("a cancelled order says so instead of asking for money", () => {
  const dead = order({ status: "CANCELLED" as const });
  const body = buildOrderEmail(dead, { varietyNames: names }).body;
  assert.match(body, /Cancelled\./);
  assert.ok(!/to collect/.test(body));
});

test("the due date and phone are included when there is one, and skipped when not", () => {
  const plain = buildOrderEmail(order(), { varietyNames: names }).body;
  assert.ok(!/Wanted by/.test(plain));
  assert.ok(!/📞/.test(plain));

  const full = buildOrderEmail(
    order({ dueAt: new Date(2026, 11, 5), customer: { name: "Grace Kim", phone: "(555) 010-4417" } }),
    { varietyNames: names },
  ).body;
  assert.match(full, /⏰ Wanted by Dec 5, 2026/);
  assert.match(full, /📞 \(555\) 010-4417/);
});

test("a link back to the order is added only when the address is known", () => {
  assert.ok(!/Open it in the tracker/.test(buildOrderEmail(order(), { varietyNames: names }).body));
  assert.match(
    buildOrderEmail(order(), { varietyNames: names, origin: "https://kimchi.example.com" }).body,
    /Open it in the tracker: https:\/\/kimchi\.example\.com\/orders\/o1/,
  );
});

test("the mailto link escapes spaces as %20, which every mail app reads", () => {
  const href = mailtoHref("her@example.com", { subject: "Kimchi order", body: "two words" });
  assert.ok(href.startsWith("mailto:her%40example.com?"));
  assert.ok(!href.includes("+"), "a + would arrive as a literal plus in the message");
  assert.match(href, /subject=Kimchi%20order/);
  assert.match(href, /body=two%20words/);
});

test("a newline survives into the link, so the layout holds", () => {
  const href = mailtoHref("her@example.com", { subject: "s", body: "line one\nline two" });
  assert.match(href, /line%20one%0Aline%20two/);
});

test("weights are listed by kimchi, not by how the number happens to sort", () => {
  const items = [
    { name: "Zucchini 16 oz", quantity: 10, unitPrice: 100, jarWeightOz: 16, varietyId: "z" },
    { name: "Apple 16 oz", quantity: 2, unitPrice: 100, jarWeightOz: 16, varietyId: "a" },
  ];
  assert.deepEqual(toMakeLines(items, { z: "Zucchini kimchi", a: "Apple kimchi" }), [
    "2 lb of Apple kimchi",
    "10 lb of Zucchini kimchi",
  ]);
});

test("the order's own weight is stated whatever its status", () => {
  assert.match(
    buildOrderEmail(order(), { varietyNames: names }).body,
    /\n⚖️ That comes to\n   7 lb of Napa cabbage kimchi/,
  );
  assert.match(
    buildOrderEmail(order({ status: "DELIVERED" as const }), { varietyNames: names }).body,
    /\n⚖️ That comes to\n/,
  );
});

test("what is still to make is reported, not re-derived from the order", () => {
  const body = buildOrderEmail(order(), {
    varietyNames: names,
    stillToMake: [{ name: "Napa cabbage kimchi", weightOz: 48 }],
  }).body;
  assert.match(body, /\n🍳 Still to make\n   3 lb of Napa cabbage kimchi/);
});

test("an order already covered says so outright", () => {
  const body = buildOrderEmail(order(), { varietyNames: names, stillToMake: [] }).body;
  assert.match(body, /\n✅ Nothing to make — it is all on the shelf already!/);
});

test("nothing is claimed about cooking when it was not worked out", () => {
  assert.ok(!/Still to make/.test(buildOrderEmail(order(), { varietyNames: names }).body));
});

test("leftovers are listed with the batch and the day it was made", () => {
  const body = buildOrderEmail(order(), {
    varietyNames: names,
    shelf: [
      { code: "B-261018-1", madeOn: new Date(2026, 9, 18), name: "Napa cabbage kimchi", weightOz: 64 },
    ],
  }).body;
  assert.match(body, /\n🧊 Already on the shelf\n   4 lb of Napa cabbage kimchi — B-261018-1, made Oct 18, 2026/);
});

test("a long tail of part-used batches is summarised rather than listed out", () => {
  const shelf = Array.from({ length: 9 }, (_, i) => ({
    code: `B-${i}`,
    madeOn: new Date(2026, 9, i + 1),
    name: "Napa cabbage kimchi",
    weightOz: 16,
  }));
  const body = buildOrderEmail(order(), { varietyNames: names, shelf }).body;
  assert.equal((body.match(/— B-/g) ?? []).length, 6);
  assert.match(body, /…and 3 more batches with some left/);
});

test("a delivered order talks about neither cooking nor the shelf", () => {
  const body = buildOrderEmail(order({ status: "DELIVERED" as const }), {
    varietyNames: names,
    stillToMake: [{ name: "Napa cabbage kimchi", weightOz: 48 }],
    shelf: [{ code: "B-1", madeOn: new Date(2026, 9, 18), name: "Napa cabbage kimchi", weightOz: 64 }],
  }).body;
  assert.ok(!/Still to make/.test(body));
  assert.ok(!/Already on the shelf/.test(body));
});

test("emoji survive the trip through the mailto link", () => {
  const email = buildOrderEmail(order(), { varietyNames: names });
  const href = mailtoHref("her@example.com", email);
  const parsed = new URL(href);

  assert.equal(parsed.searchParams.get("subject"), email.subject, "subject comes back byte for byte");
  assert.equal(parsed.searchParams.get("body"), email.body, "so does the body");
  assert.match(parsed.searchParams.get("subject") ?? "", /^🥬/);
  // Encoded as UTF-8 percent escapes rather than passed through raw.
  assert.match(href, /%F0%9F%A5%AC/);
});

test("the money emoji shows the state before the line is read", () => {
  const unpaid = buildOrderEmail(order(), { varietyNames: names }).body;
  assert.match(unpaid, /\n💵 Money\n/);

  const settled = buildOrderEmail(order({ payments: [{ amount: 9500 }] }), { varietyNames: names }).body;
  assert.match(settled, /\n✅ Money\n/);

  const part = buildOrderEmail(order({ payments: [{ amount: 3000 }] }), { varietyNames: names }).body;
  assert.match(part, /\n💵 Money\n/);

  const dead = buildOrderEmail(order({ status: "CANCELLED" as const }), { varietyNames: names }).body;
  assert.match(dead, /\n❌ Money\n/);
});

test("a count and a jar are separated by a proper multiplication sign", () => {
  const body = buildOrderEmail(order(), { varietyNames: names }).body;
  assert.match(body, /   2 × Napa cabbage kimchi — 32 oz/);
  assert.ok(!/ 2 x /.test(body), "a lowercase x is a letter, not an operator");
});

test("the email says what came off the total and why", () => {
  const { body } = buildOrderEmail(
    order({ reductionTtd: 2500, reductionReason: "one jar chipped" }),
  );
  // TT$95.00 of jars, TT$25.00 off, so TT$70.00 is what gets collected.
  assert.match(body, /TT\$95\.00 less TT\$25\.00 — one jar chipped/);
  assert.match(body, /TT\$70\.00 to collect on delivery/);
});

test("an order with nothing off says nothing about reductions", () => {
  const { body } = buildOrderEmail(order());
  assert.doesNotMatch(body, / less /);
  assert.match(body, /TT\$95\.00 to collect on delivery/);
});
