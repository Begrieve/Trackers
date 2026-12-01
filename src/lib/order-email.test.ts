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
  assert.equal(buildOrderEmail(order(), names).subject, "Kimchi order — Grace Kim — 5 jars");
});

test("one jar is not 1 jars", () => {
  const one = order({
    items: [{ name: "Napa 16 oz", quantity: 1, unitPrice: 1500, jarWeightOz: 16, varietyId: NAPA }],
  });
  assert.match(buildOrderEmail(one, names).subject, /1 jar$/);
});

test("an unpaid order says what to collect at the door", () => {
  assert.match(buildOrderEmail(order(), names).body, /\$95\.00 to collect on delivery\./);
});

test("a prepaid order says to collect nothing", () => {
  const paid = order({ payments: [{ amount: 9500 }] });
  assert.match(buildOrderEmail(paid, names).body, /Paid in full — \$95\.00\. Nothing to collect\./);
});

test("a part-paid order shows both halves, so neither is a surprise", () => {
  const part = order({ payments: [{ amount: 3000 }] });
  assert.match(part.payments.length ? buildOrderEmail(part, names).body : "", /\$30\.00 of \$95\.00 paid — \$65\.00 still to collect\./);
});

test("a cancelled order says so instead of asking for money", () => {
  const dead = order({ status: "CANCELLED" as const });
  const body = buildOrderEmail(dead, names).body;
  assert.match(body, /Cancelled\./);
  assert.ok(!/to collect/.test(body));
});

test("the due date and phone are included when there is one, and skipped when not", () => {
  const plain = buildOrderEmail(order(), names).body;
  assert.ok(!/Wanted by/.test(plain));
  assert.ok(!/Phone/.test(plain));

  const full = buildOrderEmail(
    order({ dueAt: new Date(2026, 11, 5), customer: { name: "Grace Kim", phone: "(555) 010-4417" } }),
    names,
  ).body;
  assert.match(full, /Wanted by Dec 5, 2026/);
  assert.match(full, /Phone \(555\) 010-4417/);
});

test("a link back to the order is added only when the address is known", () => {
  assert.ok(!/Open it in the tracker/.test(buildOrderEmail(order(), names).body));
  assert.match(
    buildOrderEmail(order(), names, "https://kimchi.example.com").body,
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

test("an open order asks for the kimchi; a delivered one just records it", () => {
  assert.match(buildOrderEmail(order(), names).body, /\nTo make\n/);
  assert.match(buildOrderEmail(order({ status: "DELIVERED" as const }), names).body, /\nThat came to\n/);
});
