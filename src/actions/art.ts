"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb } from "@/lib/scope";
import { requireUser } from "@/auth";
import { fromDateInputValue, parseMoney } from "@/lib/money";
import { isPaymentMethod, type PaymentMethodValue } from "@/lib/payment-methods";
import { readReduction } from "@/lib/reduction";
import type { ActionState } from "./customers";

function revalidateAll(orderId?: string) {
  revalidatePath("/");
  revalidatePath("/art");
  revalidatePath("/art/orders");
  if (orderId) revalidatePath(`/art/orders/${orderId}`);
  revalidatePath("/customers");
}

// ── What she makes ────────────────────────────────────────────────────────

const pieceSchema = z.object({
  name: z.string().trim().min(1, "Give it a name.").max(120),
  description: z.string().trim().max(400).optional(),
});

/** Optional money: blank is "not said", which is not the same as zero. */
function readOptionalMoney(raw: string): number | null | "bad" {
  const text = raw.trim();
  if (!text) return null;
  try {
    const cents = parseMoney(text);
    return cents < 0 ? "bad" : cents;
  } catch {
    return "bad";
  }
}

export async function saveArtPiece(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const db = await getDb();

  const id = String(formData.get("id") ?? "").trim();
  const parsed = pieceSchema.safeParse({
    name: String(formData.get("name") ?? ""),
    description: String(formData.get("description") ?? "") || undefined,
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const price = readOptionalMoney(String(formData.get("usualPriceTtd") ?? ""));
  const materials = readOptionalMoney(String(formData.get("usualMaterialsTtd") ?? ""));
  if (price === "bad" || materials === "bad") return { error: "Enter the amounts like 250.00" };

  const clash = await db.artPiece.findFirst({
    where: {
      name: { equals: parsed.data.name, mode: "insensitive" },
      ...(id ? { NOT: { id } } : {}),
    },
  });
  if (clash) return { error: `There is already a ${clash.name}.` };

  const data = {
    name: parsed.data.name,
    description: parsed.data.description || null,
    usualPriceTtd: price,
    usualMaterialsTtd: materials,
  };

  if (id) {
    await db.artPiece.update({
      where: { id },
      data: { ...data, active: formData.get("active") === "on" },
    });
  } else {
    await db.artPiece.create({ data });
  }

  revalidateAll();
  return { ok: true, message: `${data.name} saved` };
}

export async function toggleArtPiece(formData: FormData): Promise<void> {
  await requireUser();
  const db = await getDb();

  const id = String(formData.get("id") ?? "");
  if (!id) return;
  const piece = await db.artPiece.findUnique({ where: { id } });
  if (!piece) return;

  await db.artPiece.update({ where: { id }, data: { active: !piece.active } });
  revalidateAll();
}

// ── Orders ────────────────────────────────────────────────────────────────

/**
 * Lines come off the form as parallel arrays. Each one is a piece in its own
 * right — its own description, its own price, its own materials — because no
 * two are the same.
 */
function readLines(formData: FormData) {
  const pieceIds = formData.getAll("pieceId").map(String);
  const details = formData.getAll("detail").map(String);
  const quantities = formData.getAll("quantity").map((q) => Number(String(q) || 0));
  const prices = formData.getAll("unitPriceTtd").map(String);
  const materials = formData.getAll("materialsTtd").map(String);
  const supplied = formData.getAll("clientSupplied").map(String);

  return pieceIds
    .map((pieceId, i) => ({
      pieceId,
      detail: details[i] ?? "",
      quantity: quantities[i] ?? 0,
      price: prices[i] ?? "",
      materials: materials[i] ?? "",
      clientSupplied: supplied[i] === "on",
    }))
    .filter((l) => l.pieceId && Number.isFinite(l.quantity) && l.quantity > 0);
}

export async function createArtOrder(_prev: ActionState, formData: FormData): Promise<ActionState> {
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

  // A kind of piece she has not painted before, typed straight into the
  // order rather than added to her list first — the same move as typing a
  // name for someone who is not in the book yet.
  const freshName = String(formData.get("newPieceName") ?? "").trim();
  const freshQtyRaw = Number(String(formData.get("newPieceQuantity") ?? "").trim() || 0);
  const freshQty = Number.isFinite(freshQtyRaw) ? Math.trunc(freshQtyRaw) : 0;
  const hasFresh = freshName.length > 0 && freshQty > 0;

  const lines = readLines(formData);
  if (lines.length === 0 && !hasFresh) {
    return { error: "Add at least one piece with a quantity." };
  }
  if (freshName && freshQty <= 0) return { error: `How many ${freshName}?` };
  if (!freshName && freshQty > 0) return { error: "What is the new piece called?" };

  const pieces = await db.artPiece.findMany({
    where: { id: { in: lines.map((l) => l.pieceId) } },
  });
  const byId = new Map(pieces.map((p) => [p.id, p]));
  if (lines.some((l) => !byId.has(l.pieceId))) {
    return { error: "One of those no longer exists." };
  }

  const prepared = [];
  for (const line of lines) {
    const piece = byId.get(line.pieceId)!;

    let unitPriceTtd: number;
    if (line.price.trim()) {
      try {
        unitPriceTtd = parseMoney(line.price);
      } catch {
        return { error: "Enter the price like 250.00" };
      }
    } else if (piece.usualPriceTtd !== null) {
      unitPriceTtd = piece.usualPriceTtd;
    } else {
      return { error: `What are you charging for the ${piece.name}?` };
    }
    if (unitPriceTtd < 0) return { error: "A price cannot be negative." };

    // Nothing was bought when the client brought their own, so the materials
    // box is ignored rather than argued with.
    let materialsTtd = 0;
    if (!line.clientSupplied) {
      if (line.materials.trim()) {
        try {
          materialsTtd = parseMoney(line.materials);
        } catch {
          return { error: "Enter the materials cost like 40.00" };
        }
      } else {
        materialsTtd = piece.usualMaterialsTtd ?? 0;
      }
      if (materialsTtd < 0) return { error: "A cost cannot be negative." };
    }

    prepared.push({
      pieceId: piece.id,
      name: piece.name,
      detail: line.detail.trim() || null,
      quantity: line.quantity,
      unitPriceTtd,
      materialsTtd,
      clientSupplied: line.clientSupplied,
    });
  }

  if (hasFresh) {
    const supplied = formData.get("newPieceSupplied") === "on";

    // There is no list price to fall back on for something being painted for
    // the first time, so the price has to be said.
    const rawPrice = String(formData.get("newPiecePrice") ?? "").trim();
    if (!rawPrice) return { error: `What are you charging for the ${freshName}?` };
    let unitPriceTtd: number;
    try {
      unitPriceTtd = parseMoney(rawPrice);
    } catch {
      return { error: "Enter the price like 250.00" };
    }
    if (unitPriceTtd < 0) return { error: "A price cannot be negative." };

    let materialsTtd = 0;
    if (!supplied) {
      const rawMaterials = String(formData.get("newPieceMaterials") ?? "").trim();
      if (rawMaterials) {
        try {
          materialsTtd = parseMoney(rawMaterials);
        } catch {
          return { error: "Enter the materials cost like 40.00" };
        }
      }
      if (materialsTtd < 0) return { error: "A cost cannot be negative." };
    }

    // Match what is already on her list rather than making a near-twin of it,
    // the same way a person typed in by name is matched before being made.
    // One she had switched off is being painted again, so it comes back on.
    const existing = await db.artPiece.findFirst({
      where: { name: { equals: freshName, mode: "insensitive" } },
    });
    const piece = existing
      ? existing.active
        ? existing
        : await db.artPiece.update({ where: { id: existing.id }, data: { active: true } })
      : await db.artPiece.create({
          data: {
            name: freshName,
            usualPriceTtd: unitPriceTtd,
            // What a blank costs is not known from a job where the client
            // brought their own, so it stays unsaid rather than becoming zero.
            usualMaterialsTtd: supplied ? null : materialsTtd,
          },
        });

    prepared.push({
      pieceId: piece.id,
      name: piece.name,
      detail: String(formData.get("newPieceDetail") ?? "").trim() || null,
      quantity: freshQty,
      unitPriceTtd,
      materialsTtd,
      clientSupplied: supplied,
    });
  }

  const delivered = formData.get("delivered") === "on";

  let prepaid = 0;
  const prepaidRaw = String(formData.get("prepaidAmount") ?? "").trim();
  if (prepaidRaw) {
    try {
      prepaid = parseMoney(prepaidRaw);
    } catch {
      return { error: "Enter the amount paid like 100.00" };
    }
    if (prepaid < 0) return { error: "A payment cannot be negative." };
  }

  const methodRaw = String(formData.get("prepaidMethod") ?? "CASH");
  const method: PaymentMethodValue = isPaymentMethod(methodRaw) ? methodRaw : "CASH";

  const order = await db.artOrder.create({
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
        ? { payments: { create: { customerId, amount: prepaid, method, recordedById: user.id } } }
        : {}),
    },
  });

  revalidateAll(order.id);
  redirect(`/art/orders/${order.id}`);
}

export async function setArtOrderStatus(formData: FormData): Promise<void> {
  await requireUser();
  const db = await getDb();

  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "");
  if (!id || !["PENDING", "DELIVERED", "CANCELLED"].includes(status)) return;

  await db.artOrder.update({
    where: { id },
    data: {
      status: status as "PENDING" | "DELIVERED" | "CANCELLED",
      deliveredAt: status === "DELIVERED" ? new Date() : null,
    },
  });

  revalidateAll(id);
}

export async function deleteArtOrder(formData: FormData): Promise<void> {
  await requireUser();
  const db = await getDb();

  const id = String(formData.get("id") ?? "");
  if (!id) return;

  await db.artOrder.deleteMany({ where: { id } });
  revalidateAll();
  redirect("/art/orders");
}

export async function addArtPayment(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const db = await getDb();

  const orderId = String(formData.get("orderId") ?? "");
  if (!orderId) return { error: "Missing order" };

  const order = await db.artOrder.findUnique({ where: { id: orderId } });
  if (!order) return { error: "That order no longer exists." };

  let amount: number;
  try {
    amount = parseMoney(String(formData.get("amount") ?? ""));
  } catch {
    return { error: "Enter an amount like 250.00" };
  }
  if (amount <= 0) return { error: "Enter an amount greater than zero." };

  const methodRaw = String(formData.get("method") ?? "CASH");

  await db.artPayment.create({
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

export async function removeArtPayment(formData: FormData): Promise<void> {
  await requireUser();
  const db = await getDb();

  const id = String(formData.get("id") ?? "");
  if (!id) return;

  const removed = await db.artPayment.deleteMany({ where: { id } });
  if (removed.count > 0) revalidateAll(String(formData.get("orderId") ?? "") || undefined);
}

/**
 * Something taken off this order's total — a chipped glass out of a set of
 * twelve, say, handed over at a lower price. The piece keeps the price it was
 * sold at; what came off is recorded here with its reason, and the profit
 * follows the money actually charged.
 */
export async function setArtOrderReduction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireUser();
  const db = await getDb();

  const orderId = String(formData.get("orderId") ?? "");
  if (!orderId) return { error: "Missing order" };

  const order = await db.artOrder.findUnique({
    where: { id: orderId },
    include: { items: { select: { quantity: true, unitPriceTtd: true } } },
  });
  if (!order) return { error: "That order no longer exists." };

  const subtotal = order.items.reduce((sum, i) => sum + i.quantity * i.unitPriceTtd, 0);
  const read = readReduction({
    amount: String(formData.get("amount") ?? ""),
    reason: String(formData.get("reason") ?? ""),
    subtotal,
  });
  if (!read.ok) return { error: read.error };

  await db.artOrder.update({
    where: { id: orderId },
    data: { reductionTtd: read.amount, reductionReason: read.reason },
  });

  revalidateAll(orderId);
  return { ok: true, message: read.amount > 0 ? "Taken off" : "Full price again" };
}
