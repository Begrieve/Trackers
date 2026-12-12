"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb } from "@/lib/scope";
import { requireUser } from "@/auth";
import { fromDateInputValue, parseMoney } from "@/lib/money";
import { isPaymentMethod, type PaymentMethodValue } from "@/lib/payment-methods";
import { parseRate, priceWithMarkup } from "@/lib/trackers";
import { latestUnitCost } from "@/lib/tracker-queries";
import { PEBBLEBEE } from "@/lib/pebblebee";
import type { ActionState } from "./customers";

function revalidateAll(orderId?: string) {
  revalidatePath("/trackers");
  revalidatePath("/trackers/buys");
  revalidatePath("/trackers/orders");
  revalidatePath("/trackers/sheet");
  if (orderId) revalidatePath(`/trackers/orders/${orderId}`);
  revalidatePath("/customers");
}

// ── Types of tracker ──────────────────────────────────────────────────────

const trackerSchema = z.object({
  name: z.string().trim().min(1, "Give it a name.").max(120),
  description: z.string().trim().max(400).optional(),
  imageUrl: z.string().trim().max(2000).optional(),
  specs: z.string().trim().max(4000).optional(),
  vendorUrl: z.string().trim().max(2000).optional(),
  markupPct: z.coerce
    .number()
    .int("Use a whole percent, like 30.")
    .min(0, "A mark-up cannot be negative.")
    .max(1000, "That mark-up looks like a typo."),
});

export async function saveTracker(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const db = await getDb();

  const id = String(formData.get("id") ?? "").trim();
  const parsed = trackerSchema.safeParse({
    name: String(formData.get("name") ?? ""),
    description: String(formData.get("description") ?? "") || undefined,
    imageUrl: String(formData.get("imageUrl") ?? "") || undefined,
    specs: String(formData.get("specs") ?? "") || undefined,
    vendorUrl: String(formData.get("vendorUrl") ?? "") || undefined,
    markupPct: String(formData.get("markupPct") ?? "30"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  // Blank means "go back to the mark-up", which is different from zero.
  const priceRaw = String(formData.get("priceTtd") ?? "").trim();
  let priceTtd: number | null = null;
  if (priceRaw) {
    try {
      priceTtd = parseMoney(priceRaw);
    } catch {
      return { error: "Enter the price like 330.00" };
    }
    if (priceTtd < 0) return { error: "A price cannot be negative." };
  }

  const data = {
    priceTtd,
    name: parsed.data.name,
    description: parsed.data.description || null,
    imageUrl: parsed.data.imageUrl || null,
    specs: parsed.data.specs || null,
    vendorUrl: parsed.data.vendorUrl || null,
    markupPct: parsed.data.markupPct,
  };

  const clash = await db.tracker.findFirst({
    where: { name: { equals: data.name, mode: "insensitive" }, ...(id ? { NOT: { id } } : {}) },
  });
  if (clash) return { error: `There is already a tracker called ${clash.name}.` };

  if (id) {
    await db.tracker.update({
      where: { id },
      data: { ...data, active: formData.get("active") === "on" },
    });
  } else {
    await db.tracker.create({ data });
  }

  revalidateAll();
  return { ok: true, message: `${data.name} saved` };
}

/**
 * Add devices from a vendor's range in one go.
 *
 * Typing a spec sheet in by hand is how spec sheets end up wrong, so the ones
 * you stock come straight from the catalogue. Importing the same range twice
 * refreshes what the vendor says and leaves your own mark-up alone — that
 * part is your decision, not theirs.
 */
export async function importFromCatalogue(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireUser();
  const db = await getDb();

  const handles = new Set(formData.getAll("handle").map(String).filter(Boolean));
  if (handles.size === 0) return { error: "Pick at least one to add." };

  let added = 0;
  let updated = 0;

  for (const item of PEBBLEBEE) {
    if (!handles.has(item.handle)) continue;

    const existing = await db.tracker.findFirst({
      where: {
        OR: [{ catalogueId: item.handle }, { name: { equals: item.name, mode: "insensitive" } }],
      },
    });

    const fromVendor = {
      name: item.name,
      description: item.blurb,
      imageUrl: item.imageUrl,
      specs: item.specs,
      vendorUrl: item.vendorUrl,
      catalogueId: item.handle,
    };

    if (existing) {
      await db.tracker.update({ where: { id: existing.id }, data: fromVendor });
      updated += 1;
    } else {
      await db.tracker.create({ data: fromVendor });
      added += 1;
    }
  }

  revalidateAll();
  revalidatePath("/trackers/sheet");
  const parts = [
    added > 0 ? `${added} added` : null,
    updated > 0 ? `${updated} refreshed` : null,
  ].filter(Boolean);
  return { ok: true, message: parts.join(", ") || "Nothing to do" };
}

export async function toggleTracker(formData: FormData): Promise<void> {
  await requireUser();
  const db = await getDb();

  const id = String(formData.get("id") ?? "");
  if (!id) return;
  const tracker = await db.tracker.findUnique({ where: { id } });
  if (!tracker) return;

  await db.tracker.update({ where: { id }, data: { active: !tracker.active } });
  revalidateAll();
}

// ── Buying stock in ───────────────────────────────────────────────────────

/**
 * A supplier order: several devices, plus the charges that belong to the
 * order rather than to any one of them.
 */
export async function recordBuy(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const db = await getDb();

  const trackerIds = formData.getAll("lineTrackerId").map(String);
  const quantities = formData.getAll("lineQuantity").map((q) => Number(String(q) || 0));
  const unitCosts = formData.getAll("lineUnitCostUsd").map(String);

  const lines: { trackerId: string; quantity: number; unitCostUsd: number }[] = [];
  for (const [i, trackerId] of trackerIds.entries()) {
    const quantity = quantities[i] ?? 0;
    if (!trackerId || !Number.isInteger(quantity) || quantity <= 0) continue;

    let unitCostUsd: number;
    try {
      unitCostUsd = parseMoney(unitCosts[i] || "0");
    } catch {
      return { error: "Enter each price like 25.00" };
    }
    if (unitCostUsd < 0) return { error: "A price cannot be negative." };
    lines.push({ trackerId, quantity, unitCostUsd });
  }

  if (lines.length === 0) return { error: "Add at least one device with a quantity." };

  let shippingUsd: number;
  let taxUsd: number;
  let dutyTtd: number;
  try {
    shippingUsd = parseMoney(String(formData.get("shippingUsd") ?? "") || "0");
    taxUsd = parseMoney(String(formData.get("taxUsd") ?? "") || "0");
    dutyTtd = parseMoney(String(formData.get("dutyTtd") ?? "") || "0");
  } catch {
    return { error: "Enter the charges like 40.00" };
  }
  if (shippingUsd < 0 || taxUsd < 0 || dutyTtd < 0) return { error: "Costs cannot be negative." };

  // Blank means trust the arithmetic; a figure means that is what was really
  // charged, and the difference is carried as an adjustment.
  const invoiceRaw = String(formData.get("invoiceTotalUsd") ?? "").trim();
  let invoiceTotalUsd: number | null = null;
  if (invoiceRaw) {
    try {
      invoiceTotalUsd = parseMoney(invoiceRaw);
    } catch {
      return { error: "Enter the order total like 517.50" };
    }
    if (invoiceTotalUsd < 0) return { error: "An order total cannot be negative." };
  }

  let rate: number;
  try {
    rate = parseRate(String(formData.get("rate") ?? ""));
  } catch {
    return { error: "Enter the rate you got, like 6.80" };
  }

  const units = lines.reduce((sum, l) => sum + l.quantity, 0);

  await db.trackerBuy.create({
    data: {
      shippingUsd,
      taxUsd,
      dutyTtd,
      invoiceTotalUsd,
      rate,
      boughtOn: fromDateInputValue(String(formData.get("boughtOn") ?? "")) ?? new Date(),
      reference: String(formData.get("reference") ?? "").trim() || null,
      notes: String(formData.get("notes") ?? "").trim() || null,
      lines: { create: lines },
    },
  });

  revalidateAll();
  return {
    ok: true,
    message: `${units} ${units === 1 ? "device" : "devices"} on ${lines.length} ${lines.length === 1 ? "line" : "lines"}`,
  };
}

export async function removeBuy(formData: FormData): Promise<void> {
  await requireUser();
  const db = await getDb();

  const id = String(formData.get("id") ?? "");
  if (!id) return;

  // Sales already costed against this purchase keep their own frozen cost, so
  // deleting it rewrites no profit — the link is simply cleared.
  await db.trackerBuy.deleteMany({ where: { id } });
  revalidateAll();
}

// ── Selling ───────────────────────────────────────────────────────────────

/**
 * Lines come off the form as parallel arrays, the way the kimchi order form
 * sends them. A line with no quantity is someone leaving a row blank.
 */
function readLines(formData: FormData) {
  const trackerIds = formData.getAll("trackerId").map(String);
  const quantities = formData.getAll("quantity").map((q) => Number(String(q) || 0));
  const prices = formData.getAll("unitPriceTtd").map(String);
  const costs = formData.getAll("unitCostTtd").map(String);
  const buyIds = formData.getAll("buyId").map(String);

  return trackerIds
    .map((trackerId, i) => ({
      trackerId,
      quantity: quantities[i] ?? 0,
      price: prices[i] ?? "",
      cost: costs[i] ?? "",
      buyId: buyIds[i] ?? "",
    }))
    .filter((l) => l.trackerId && Number.isFinite(l.quantity) && l.quantity > 0);
}

export async function createTrackerOrder(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const db = await getDb();

  let customerId = String(formData.get("customerId") ?? "").trim();
  const newCustomerName = String(formData.get("newCustomerName") ?? "").trim();
  if (!customerId) {
    if (!newCustomerName) return { error: "Pick a person or type a new name." };
    const existing = await db.customer.findFirst({
      where: { name: { equals: newCustomerName, mode: "insensitive" } },
    });
    customerId = existing?.id ?? (await db.customer.create({ data: { name: newCustomerName } })).id;
  }

  const lines = readLines(formData);
  if (lines.length === 0) return { error: "Add at least one tracker with a quantity." };

  const trackers = await db.tracker.findMany({
    where: { id: { in: lines.map((l) => l.trackerId) } },
  });
  const byId = new Map(trackers.map((t) => [t.id, t]));

  // Every supplier order, because what a device cost depends on the order it
  // came in on — its share of that order's shipping, tax and adjustment.
  const buys = await db.trackerBuy.findMany({
    orderBy: { boughtOn: "desc" },
    select: {
      id: true,
      shippingUsd: true,
      taxUsd: true,
      dutyTtd: true,
      invoiceTotalUsd: true,
      rate: true,
      boughtOn: true,
      lines: { select: { id: true, trackerId: true, quantity: true, unitCostUsd: true } },
    },
  });
  if (lines.some((l) => !byId.has(l.trackerId))) {
    return { error: "One of those trackers no longer exists." };
  }

  const prepared: {
    trackerId: string;
    buyId: string | null;
    name: string;
    quantity: number;
    unitPriceTtd: number;
    unitCostTtd: number;
  }[] = [];

  for (const line of lines) {
    const tracker = byId.get(line.trackerId)!;

    // The cost comes from the supplier order it is being sold out of. A
    // one-off ordered in for someone has none behind it, so the cost is typed
    // on the line instead — that is the "both happen" case.
    const buy = line.buyId
      ? buys.find((b) => b.id === line.buyId)
      : buys.find((b) => b.lines.some((l) => l.trackerId === tracker.id));

    let unitCostTtd: number;
    if (line.cost.trim()) {
      try {
        unitCostTtd = parseMoney(line.cost);
      } catch {
        return { error: "Enter the cost like 212.20" };
      }
    } else if (buy) {
      const fromBuy = latestUnitCost([buy], tracker.id);
      if (fromBuy === null) {
        return { error: `That purchase has no ${tracker.name} on it.` };
      }
      unitCostTtd = fromBuy;
    } else {
      return {
        error: `No purchase recorded for ${tracker.name} yet — record one, or type what it cost you.`,
      };
    }
    if (unitCostTtd < 0) return { error: "A cost cannot be negative." };

    let unitPriceTtd: number;
    if (line.price.trim()) {
      try {
        unitPriceTtd = parseMoney(line.price);
      } catch {
        return { error: "Enter the price like 275.86" };
      }
    } else {
      unitPriceTtd = tracker.priceTtd ?? priceWithMarkup(unitCostTtd, tracker.markupPct);
    }
    if (unitPriceTtd < 0) return { error: "A price cannot be negative." };

    prepared.push({
      trackerId: tracker.id,
      buyId: line.cost.trim() && !line.buyId ? null : (buy?.id ?? null),
      name: tracker.name,
      quantity: line.quantity,
      unitPriceTtd,
      unitCostTtd,
    });
  }

  const delivered = formData.get("delivered") === "on";

  let prepaid = 0;
  const prepaidRaw = String(formData.get("prepaidAmount") ?? "").trim();
  if (prepaidRaw) {
    try {
      prepaid = parseMoney(prepaidRaw);
    } catch {
      return { error: "Enter the amount paid like 275.86" };
    }
    if (prepaid < 0) return { error: "A payment cannot be negative." };
  }

  const methodRaw = String(formData.get("prepaidMethod") ?? "CASH");
  const method: PaymentMethodValue = isPaymentMethod(methodRaw) ? methodRaw : "CASH";

  const order = await db.trackerOrder.create({
    data: {
      customerId,
      createdById: user.id,
      orderedAt: fromDateInputValue(String(formData.get("orderedAt") ?? "")) ?? new Date(),
      dueAt: fromDateInputValue(String(formData.get("dueAt") ?? "")),
      notes: String(formData.get("notes") ?? "").trim() || null,
      status: delivered ? "DELIVERED" : "PENDING",
      deliveredAt: delivered ? new Date() : null,
      items: { create: prepared },
      ...(prepaid > 0
        ? {
            payments: {
              create: { customerId, amount: prepaid, method, recordedById: user.id },
            },
          }
        : {}),
    },
  });

  revalidateAll(order.id);
  redirect(`/trackers/orders/${order.id}`);
}

export async function setTrackerOrderStatus(formData: FormData): Promise<void> {
  await requireUser();
  const db = await getDb();

  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "");
  if (!id || !["PENDING", "DELIVERED", "CANCELLED"].includes(status)) return;

  await db.trackerOrder.update({
    where: { id },
    data: {
      status: status as "PENDING" | "DELIVERED" | "CANCELLED",
      deliveredAt: status === "DELIVERED" ? new Date() : null,
    },
  });

  revalidateAll(id);
}

export async function deleteTrackerOrder(formData: FormData): Promise<void> {
  await requireUser();
  const db = await getDb();

  const id = String(formData.get("id") ?? "");
  if (!id) return;

  await db.trackerOrder.deleteMany({ where: { id } });
  revalidateAll();
  redirect("/trackers/orders");
}

export async function addTrackerPayment(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const db = await getDb();

  const orderId = String(formData.get("orderId") ?? "");
  if (!orderId) return { error: "Missing order" };

  const order = await db.trackerOrder.findUnique({ where: { id: orderId } });
  if (!order) return { error: "That order no longer exists." };

  let amount: number;
  try {
    amount = parseMoney(String(formData.get("amount") ?? ""));
  } catch {
    return { error: "Enter an amount like 275.86" };
  }
  if (amount <= 0) return { error: "Enter an amount greater than zero." };

  const methodRaw = String(formData.get("method") ?? "CASH");

  await db.trackerPayment.create({
    data: {
      orderId,
      customerId: order.customerId,
      amount,
      method: isPaymentMethod(methodRaw) ? methodRaw : "CASH",
      paidAt: fromDateInputValue(String(formData.get("paidAt") ?? "")) ?? new Date(),
      note: String(formData.get("note") ?? "").trim() || null,
      recordedById: user.id,
    },
  });

  revalidateAll(orderId);
  return { ok: true };
}

export async function removeTrackerPayment(formData: FormData): Promise<void> {
  await requireUser();
  const db = await getDb();

  const id = String(formData.get("id") ?? "");
  if (!id) return;

  const payment = await db.trackerPayment.deleteMany({ where: { id } });
  if (payment.count > 0) revalidateAll(String(formData.get("orderId") ?? "") || undefined);
}
