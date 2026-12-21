import { formatDate, formatMoney } from "./money";
import { formatWeight } from "./weight";

/**
 * An order written out for someone to read in their inbox.
 *
 * Plain text on purpose: it has to survive every mail app, and it is meant to
 * be glanced at on a phone. The weight to make is spelled out because that is
 * the part a request to cook actually turns on — "3 jars" is not an
 * instruction, "3 lb of napa" is.
 */

export type EmailableOrder = {
  id: string;
  status: "PENDING" | "DELIVERED" | "CANCELLED";
  orderedAt: Date | string;
  dueAt: Date | string | null;
  notes?: string | null;
  customer: { name: string; phone?: string | null };
  items: {
    name: string;
    quantity: number;
    unitPrice: number;
    jarWeightOz: number;
    varietyId: string | null;
  }[];
  payments: { amount: number }[];
  /** TT cents taken off the total, if anything was. */
  reductionTtd?: number;
  reductionReason?: string | null;
};

export type OrderEmail = { subject: string; body: string };

/** A batch with kimchi still in it, as the shelf lines read it. */
export type ShelfLine = { code: string; madeOn: Date | string; name: string; weightOz: number };

export type OrderEmailContext = {
  varietyNames?: Record<string, string>;
  origin?: string;
  /**
   * What this order still needs cooked, after the kimchi already made has been
   * shared out across open orders. Undefined means it was not worked out, and
   * the email says nothing rather than guessing.
   */
  stillToMake?: { varietyId?: string; name: string; weightOz: number }[];
  /** What is physically left in each batch, oldest first. */
  shelf?: ShelfLine[];
};

/** Keeps the mail short when there is a long tail of part-used batches. */
const SHELF_LINES = 6;

/**
 * A mailto body is plain text — there is nowhere to put a colour or a weight
 * of type in it. So the liveliness has to come from the characters
 * themselves: an emoji per section, a rule under the name, and a proper ×
 * between a count and a jar.
 */
const RULE = "━━━━━━━━━━━━━━━━━━━━";

/** Jars of the same kimchi add up to a weight, whatever sizes they came in. */
export function toMakeLines(
  items: EmailableOrder["items"],
  varietyNames: Record<string, string>,
): string[] {
  const byVariety = new Map<string, number>();
  for (const item of items) {
    if (!item.varietyId) continue;
    const oz = item.quantity * item.jarWeightOz;
    byVariety.set(item.varietyId, (byVariety.get(item.varietyId) ?? 0) + oz);
  }
  // Sorted by kimchi, not by the formatted weight — "2 lb" sorting before
  // "8 lb" is luck, and "10 lb" would sort before both.
  return [...byVariety.entries()]
    .map(([varietyId, oz]) => ({ name: varietyNames[varietyId] ?? "kimchi", oz }))
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((row) => `${formatWeight(row.oz)} of ${row.name}`);
}

/** The emoji carries the state at a glance, before the line is even read. */
function moneyEmoji(total: number, paid: number, status: EmailableOrder["status"]): string {
  if (status === "CANCELLED") return "❌";
  if (paid === 0) return "💵";
  return paid - total >= 0 ? "✅" : "💵";
}

function moneyLine(total: number, paid: number, status: EmailableOrder["status"]): string {
  if (status === "CANCELLED") return "Cancelled.";
  const owed = total - paid;
  if (paid === 0) return `${formatMoney(total)} to collect on delivery.`;
  if (owed <= 0) return `Paid in full — ${formatMoney(paid)}. Nothing to collect.`;
  return `${formatMoney(paid)} of ${formatMoney(total)} paid — ${formatMoney(owed)} still to collect.`;
}

export function buildOrderEmail(
  order: EmailableOrder,
  context: OrderEmailContext = {},
): OrderEmail {
  const { varietyNames = {}, origin, stillToMake, shelf } = context;
  const jars = order.items.reduce((sum, i) => sum + i.quantity, 0);
  const subtotal = order.items.reduce((sum, i) => sum + i.quantity * i.unitPrice, 0);
  const reduction = Math.min(Math.max(order.reductionTtd ?? 0, 0), subtotal);
  const total = subtotal - reduction;
  const paid = order.payments.reduce((sum, p) => sum + p.amount, 0);

  const subject = `🥬 Kimchi order — ${order.customer.name} — ${jars} ${jars === 1 ? "jar" : "jars"}`;

  const lines: string[] = [`🥬 Order for ${order.customer.name}`, RULE, ""];
  lines.push(`📅 Ordered ${formatDate(order.orderedAt)}`);
  if (order.dueAt) lines.push(`⏰ Wanted by ${formatDate(order.dueAt)}`);
  if (order.customer.phone) lines.push(`📞 ${order.customer.phone}`);

  lines.push("", "📦 Jars");
  for (const item of order.items) {
    lines.push(`   ${item.quantity} × ${item.name}`);
  }

  const weights = toMakeLines(order.items, varietyNames);
  if (weights.length > 0) {
    lines.push("", "⚖️ That comes to");
    for (const line of weights) lines.push(`   ${line}`);
  }

  // Only on an open order: on a delivered one nothing is owed and the shelf
  // has already moved on.
  if (order.status === "PENDING" && stillToMake) {
    if (stillToMake.length === 0) {
      lines.push("", "✅ Nothing to make — it is all on the shelf already!");
    } else {
      lines.push("", "🍳 Still to make");
      for (const row of stillToMake) {
        const name = (row.varietyId && varietyNames[row.varietyId]) || row.name;
        lines.push(`   ${formatWeight(row.weightOz)} of ${name}`);
      }
    }
  }

  if (order.status === "PENDING" && shelf && shelf.length > 0) {
    lines.push("", "🧊 Already on the shelf");
    for (const row of shelf.slice(0, SHELF_LINES)) {
      lines.push(`   ${formatWeight(row.weightOz)} of ${row.name} — ${row.code}, made ${formatDate(row.madeOn)}`);
    }
    const rest = shelf.length - SHELF_LINES;
    if (rest > 0) lines.push(`   …and ${rest} more ${rest === 1 ? "batch" : "batches"} with some left`);
  }

  lines.push("", `${moneyEmoji(total, paid, order.status)} Money`);
  if (reduction > 0) {
    const why = order.reductionReason?.trim();
    lines.push(
      `   ${formatMoney(subtotal)} less ${formatMoney(reduction)}${why ? ` — ${why}` : ""}`,
    );
  }
  lines.push(`   ${moneyLine(total, paid, order.status)}`);

  if (order.notes?.trim()) {
    lines.push("", "📝 Notes", `   ${order.notes.trim()}`);
  }

  if (origin) {
    lines.push("", RULE, `🔗 Open it in the tracker: ${origin}/orders/${order.id}`);
  }

  return { subject, body: lines.join("\n") };
}

/** A mailto link the phone or laptop hands to whatever mail app is set up. */
export function mailtoHref(to: string, email: OrderEmail): string {
  const query = new URLSearchParams({ subject: email.subject, body: email.body });
  // URLSearchParams encodes a space as "+", which some mail clients paste
  // literally into the message rather than reading as a space.
  const params = query.toString().replace(/\+/g, "%20");
  return `mailto:${encodeURIComponent(to.trim())}?${params}`;
}
