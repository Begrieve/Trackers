"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb } from "@/lib/scope";
import { requireUser } from "@/auth";
import { parseMoney } from "@/lib/money";
import type { ActionState } from "./customers";
import { PAYMENT_METHODS, isPaymentMethod, type PaymentMethodValue } from "@/lib/payment-methods";
import { readReduction } from "@/lib/reduction";
import { orderMath } from "@/lib/ledger";



function parseDate(value: FormDataEntryValue | null): Date | null {
  const raw = String(value ?? "").trim();
  if (!raw) return null;
  const date = new Date(`${raw}T12:00:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}

function readLineItems(formData: FormData) {
  const productIds = formData.getAll("productId").map(String);
  const quantities = formData.getAll("quantity").map((q) => Number(String(q) || 0));

  return productIds
    .map((productId, index) => ({ productId, quantity: quantities[index] ?? 0 }))
    .filter((line) => line.productId && Number.isFinite(line.quantity) && line.quantity > 0);
}

function revalidateAll(orderId?: string) {
  revalidatePath("/");
  revalidatePath("/orders");
  revalidatePath("/deliveries");
  revalidatePath("/customers");
  revalidatePath("/orders/new");
  if (orderId) revalidatePath(`/orders/${orderId}`);
}

export async function createOrder(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const db = await getDb();
  const user = await requireUser();

  let customerId = String(formData.get("customerId") ?? "").trim();
  const newCustomerName = String(formData.get("newCustomerName") ?? "").trim();

  if (!customerId) {
    if (!newCustomerName) return { error: "Pick a person or type a new name." };
    const created = await db.customer.create({ data: { name: newCustomerName } });
    customerId = created.id;
  }

  const lines = readLineItems(formData);
  if (lines.length === 0) return { error: "Add at least one item with a quantity." };

  const products = await db.product.findMany({
    where: { id: { in: lines.map((l) => l.productId) } },
  });
  const byId = new Map(products.map((p) => [p.id, p]));
  if (lines.some((l) => !byId.has(l.productId))) return { error: "One of those products no longer exists." };

  const prepaidRaw = String(formData.get("prepaidAmount") ?? "").trim();
  let prepaid = 0;
  if (prepaidRaw) {
    try {
      prepaid = parseMoney(prepaidRaw);
    } catch {
      return { error: "Enter the amount paid like 25.00" };
    }
    if (prepaid < 0) return { error: "Payment can't be negative." };
  }

  const methodRaw = String(formData.get("prepaidMethod") ?? "CASH");
  const method: PaymentMethodValue = isPaymentMethod(methodRaw) ? methodRaw : "CASH";

  const delivered = formData.get("delivered") === "on";
  const orderedAt = parseDate(formData.get("orderedAt")) ?? new Date();

  const order = await db.order.create({
    data: {
      customerId,
      createdById: user.id,
      orderedAt,
      dueAt: parseDate(formData.get("dueAt")),
      notes: String(formData.get("notes") ?? "").trim() || null,
      status: delivered ? "DELIVERED" : "PENDING",
      deliveredAt: delivered ? new Date() : null,
      items: {
        create: lines.map((line) => {
          const product = byId.get(line.productId)!;
          return {
            productId: product.id,
            name: product.name,
            quantity: line.quantity,
            unitPrice: product.unitPrice,
            varietyId: product.varietyId,
            jarWeightOz: product.jarWeightOz,
          };
        }),
      },
      ...(prepaid > 0
        ? {
            payments: {
              create: {
                customerId,
                amount: prepaid,
                method,
                recordedById: user.id,
                note: delivered ? "Paid at delivery" : "Prepaid at order",
              },
            },
          }
        : {}),
    },
  });

  revalidateAll(order.id);
  redirect(`/orders/${order.id}`);
}

export async function updateOrder(formData: FormData): Promise<void> {
  const db = await getDb();
  await requireUser();
  const id = String(formData.get("id") ?? "");
  if (!id) return;

  await db.order.update({
    where: { id },
    data: {
      orderedAt: parseDate(formData.get("orderedAt")) ?? undefined,
      dueAt: parseDate(formData.get("dueAt")),
      notes: String(formData.get("notes") ?? "").trim() || null,
    },
  });

  revalidateAll(id);
}

export async function setOrderStatus(formData: FormData): Promise<void> {
  const db = await getDb();
  await requireUser();
  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "");
  if (!id || !["PENDING", "DELIVERED", "CANCELLED"].includes(status)) return;

  await db.order.update({
    where: { id },
    data: {
      status: status as "PENDING" | "DELIVERED" | "CANCELLED",
      deliveredAt: status === "DELIVERED" ? new Date() : null,
    },
  });

  revalidateAll(id);
}

export async function deleteOrder(formData: FormData): Promise<void> {
  const db = await getDb();
  await requireUser();
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  await db.order.delete({ where: { id } });
  revalidateAll();
  redirect("/orders");
}

const paymentSchema = z.object({
  orderId: z.string().min(1),
  amount: z.string().trim().min(1, "Enter an amount"),
  method: z.enum(PAYMENT_METHODS),
  paidAt: z.string().optional(),
  note: z.string().trim().max(300).optional(),
});

export async function addPayment(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const db = await getDb();
  const user = await requireUser();
  const parsed = paymentSchema.safeParse({
    orderId: String(formData.get("orderId") ?? ""),
    amount: String(formData.get("amount") ?? ""),
    method: String(formData.get("method") ?? "CASH"),
    paidAt: String(formData.get("paidAt") ?? ""),
    note: String(formData.get("note") ?? ""),
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  let amount: number;
  try {
    amount = parseMoney(parsed.data.amount);
  } catch {
    return { error: "Enter an amount like 25.00" };
  }
  if (amount === 0) return { error: "Amount can't be zero." };

  const order = await db.order.findUnique({ where: { id: parsed.data.orderId } });
  if (!order) return { error: "That order no longer exists." };

  await db.payment.create({
    data: {
      orderId: order.id,
      customerId: order.customerId,
      amount,
      method: parsed.data.method,
      paidAt: parseDate(formData.get("paidAt")) ?? new Date(),
      note: parsed.data.note || null,
      recordedById: user.id,
    },
  });

  revalidateAll(order.id);
  return { ok: true };
}

export async function markPaidInFull(formData: FormData): Promise<void> {
  const db = await getDb();
  const user = await requireUser();
  const id = String(formData.get("id") ?? "");
  if (!id) return;

  const order = await db.order.findUnique({
    where: { id },
    include: { items: true, payments: true },
  });
  if (!order) return;

  // Through the shared arithmetic, so anything taken off the total is taken
  // off what "paid in full" collects too.
  const { balance } = orderMath(order);
  if (balance <= 0) return;

  await db.payment.create({
    data: {
      orderId: order.id,
      customerId: order.customerId,
      amount: balance,
      method: "CASH",
      recordedById: user.id,
      note: "Balance settled",
    },
  });

  revalidateAll(id);
}

export async function deletePayment(formData: FormData): Promise<void> {
  const db = await getDb();
  await requireUser();
  const id = String(formData.get("paymentId") ?? "");
  if (!id) return;
  const payment = await db.payment.delete({ where: { id } });
  revalidateAll(payment.orderId);
}

const editPaymentSchema = z.object({
  paymentId: z.string().min(1),
  amount: z.string().trim().min(1, "Enter an amount"),
  method: z.enum(PAYMENT_METHODS),
  note: z.string().trim().max(300).optional(),
});

/** Correct a payment recorded wrongly — wrong amount, wrong method, wrong day. */
export async function updatePayment(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const db = await getDb();
  await requireUser();
  const parsed = editPaymentSchema.safeParse({
    paymentId: String(formData.get("paymentId") ?? ""),
    amount: String(formData.get("amount") ?? ""),
    method: String(formData.get("method") ?? "CASH"),
    note: String(formData.get("note") ?? ""),
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  let amount: number;
  try {
    amount = parseMoney(parsed.data.amount);
  } catch {
    return { error: "Enter an amount like 25.00" };
  }
  if (amount === 0) return { error: "Amount can't be zero. Remove the payment instead." };

  const payment = await db.payment.findUnique({ where: { id: parsed.data.paymentId } });
  if (!payment) return { error: "That payment no longer exists." };

  await db.payment.update({
    where: { id: payment.id },
    data: {
      amount,
      method: parsed.data.method,
      paidAt: parseDate(formData.get("paidAt")) ?? payment.paidAt,
      note: parsed.data.note || null,
    },
  });

  revalidateAll(payment.orderId);
  return { ok: true };
}

/** Replace an order's line items — fixes a wrong quantity or a wrong product. */
export async function updateOrderItems(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const db = await getDb();
  await requireUser();
  const orderId = String(formData.get("orderId") ?? "");
  if (!orderId) return { error: "Missing order." };

  const lines = readLineItems(formData);
  if (lines.length === 0) return { error: "An order needs at least one item." };

  const products = await db.product.findMany({
    where: { id: { in: lines.map((l) => l.productId) } },
  });
  const byId = new Map(products.map((p) => [p.id, p]));
  if (lines.some((l) => !byId.has(l.productId))) {
    return { error: "One of those products no longer exists." };
  }

  const existing = await db.orderItem.findMany({ where: { orderId } });
  // Keep the price each line was sold at, and its batch, when that product is
  // still on the order: correcting a quantity must not silently re-price the
  // order at today's list price.
  const previous = new Map(existing.map((item) => [item.productId, item]));

  await db.$transaction([
    db.orderItem.deleteMany({ where: { orderId } }),
    db.order.update({
      where: { id: orderId },
      data: {
        items: {
          create: lines.map((line) => {
            const product = byId.get(line.productId)!;
            const before = previous.get(line.productId);
            return {
              productId: product.id,
              name: before?.name ?? product.name,
              quantity: line.quantity,
              unitPrice: before?.unitPrice ?? product.unitPrice,
              varietyId: before?.varietyId ?? product.varietyId,
              jarWeightOz: before?.jarWeightOz ?? product.jarWeightOz,
              batchId: before?.batchId ?? null,
            };
          }),
        },
      },
    }),
  ]);

  revalidateAll(orderId);
  return { ok: true };
}

/** Record which batch an order line was filled from, for traceability. */
export async function setItemBatch(formData: FormData): Promise<void> {
  const db = await getDb();
  await requireUser();
  const itemId = String(formData.get("itemId") ?? "");
  const batchId = String(formData.get("batchId") ?? "").trim();
  if (!itemId) return;

  const item = await db.orderItem.update({
    where: { id: itemId },
    data: { batchId: batchId || null },
  });

  revalidatePath("/batches");
  revalidatePath("/deliveries");
  revalidateAll(item.orderId);
}

/**
 * Something taken off this order's total — a jar that got chipped on the way,
 * or a price dropped for a good customer. The jars keep the prices they were
 * sold at; what came off is recorded here with its reason, so the order can
 * still settle on the money actually charged.
 */
export async function setOrderReduction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireUser();
  const db = await getDb();

  const orderId = String(formData.get("orderId") ?? "");
  if (!orderId) return { error: "Missing order" };

  const order = await db.order.findUnique({
    where: { id: orderId },
    include: { items: { select: { quantity: true, unitPrice: true } } },
  });
  if (!order) return { error: "That order no longer exists." };

  const subtotal = order.items.reduce((sum, i) => sum + i.quantity * i.unitPrice, 0);
  const read = readReduction({
    amount: String(formData.get("amount") ?? ""),
    reason: String(formData.get("reason") ?? ""),
    subtotal,
  });
  if (!read.ok) return { error: read.error };

  await db.order.update({
    where: { id: orderId },
    data: { reductionTtd: read.amount, reductionReason: read.reason },
  });

  revalidateAll(orderId);
  return { ok: true, message: read.amount > 0 ? "Taken off" : "Full price again" };
}
