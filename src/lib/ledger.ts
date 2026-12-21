import type { Order, OrderItem, Payment, Customer } from "@prisma/client";

export type FullOrder = Order & {
  items: (OrderItem & {
    batch?: { code: string } | null;
    /** Carried from the product so stock and cost can be weighed. */
    varietyId?: string | null;
    jarWeightOz?: number | null;
  })[];
  payments: Payment[];
  customer: Customer;
};

export type OrderMath = {
  /** What the jars come to at the prices they were sold at. */
  subtotal: number;
  /** Taken off that — a chipped jar, a discount — never more than the subtotal. */
  reduction: number;
  /** The subtotal less the reduction: what is actually being charged. */
  total: number;
  paid: number;
  /** Positive when the customer still owes; negative means they overpaid. */
  balance: number;
  /** Money owed to us on an order already handed over. */
  receivable: number;
  /** Money taken for product not yet delivered — we owe them kimchi. */
  prepaid: number;
  /** Balance we expect to collect at the moment of delivery. */
  collectOnDelivery: number;
  /** Paid past the order total, available toward a future order. */
  credit: number;
  settled: boolean;
};

export function orderMath(order: {
  status: Order["status"];
  items: { quantity: number; unitPrice: number }[];
  payments: { amount: number }[];
  /**
   * TT cents taken off the total, if anything was. Clamped here rather than
   * trusted: the items can be corrected after a reduction was recorded, and a
   * reduction bigger than the order it belongs to would hand the customer
   * money back.
   */
  reductionTtd?: number;
}): OrderMath {
  const subtotal = order.items.reduce((sum, i) => sum + i.quantity * i.unitPrice, 0);
  const reduction = Math.min(Math.max(order.reductionTtd ?? 0, 0), subtotal);
  const total = subtotal - reduction;
  const paid = order.payments.reduce((sum, p) => sum + p.amount, 0);
  const cancelled = order.status === "CANCELLED";
  const delivered = order.status === "DELIVERED";

  const balance = cancelled ? 0 : total - paid;
  const owed = Math.max(balance, 0);

  return {
    subtotal,
    reduction,
    total,
    paid,
    balance,
    receivable: delivered ? owed : 0,
    prepaid: cancelled || delivered ? 0 : Math.min(paid, total),
    collectOnDelivery: delivered ? 0 : owed,
    credit: cancelled ? paid : Math.max(paid - total, 0),
    settled: !cancelled && owed === 0,
  };
}

export type OrderBucket =
  | "AWAITING_DELIVERY"
  | "PREPAID_OWE_PRODUCT"
  | "UNPAID_RECEIVABLE"
  | "SETTLED"
  | "CANCELLED";

export function bucketOf(order: { status: Order["status"] }, math: OrderMath): OrderBucket {
  if (order.status === "CANCELLED") return "CANCELLED";
  if (order.status === "DELIVERED") return math.receivable > 0 ? "UNPAID_RECEIVABLE" : "SETTLED";
  return math.prepaid > 0 ? "PREPAID_OWE_PRODUCT" : "AWAITING_DELIVERY";
}

export const BUCKET_LABEL: Record<OrderBucket, string> = {
  AWAITING_DELIVERY: "Ordered — unpaid",
  PREPAID_OWE_PRODUCT: "Prepaid — owe product",
  UNPAID_RECEIVABLE: "Delivered — owes money",
  SETTLED: "Settled",
  CANCELLED: "Cancelled",
};

export const BUCKET_CLASS: Record<OrderBucket, string> = {
  AWAITING_DELIVERY: "bg-surface-2 text-fg-muted ring-line",
  PREPAID_OWE_PRODUCT: "bg-info-soft text-info-fg ring-info-line",
  UNPAID_RECEIVABLE: "bg-danger-soft text-danger-fg ring-danger-line",
  SETTLED: "bg-success-soft text-success-fg ring-success-line",
  CANCELLED: "bg-surface-2 text-fg-muted ring-line",
};

export type Totals = {
  ordersOpen: number;
  orderedValue: number;
  collected: number;
  receivable: number;
  prepaid: number;
  collectOnDelivery: number;
  outstanding: number;
  credit: number;
  jarsOwed: number;
};

export function rollUp(orders: FullOrder[]): Totals {
  const t: Totals = {
    ordersOpen: 0,
    orderedValue: 0,
    collected: 0,
    receivable: 0,
    prepaid: 0,
    collectOnDelivery: 0,
    outstanding: 0,
    credit: 0,
    jarsOwed: 0,
  };

  for (const order of orders) {
    const m = orderMath(order);
    if (order.status === "CANCELLED") continue;
    if (order.status === "PENDING") {
      t.ordersOpen += 1;
      t.jarsOwed += order.items.reduce((sum, i) => sum + i.quantity, 0);
    }
    t.orderedValue += m.total;
    t.collected += m.paid;
    t.receivable += m.receivable;
    t.prepaid += m.prepaid;
    t.collectOnDelivery += m.collectOnDelivery;
    t.credit += m.credit;
  }

  t.outstanding = t.receivable + t.collectOnDelivery;
  return t;
}
