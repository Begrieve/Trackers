import { getDb } from "@/lib/scope";
import {
  isEarned,
  marginOf,
  markupOf,
  priceWithMarkup,
  purchaseCosts,
  stockLeft,
  type SoldLine,
} from "@/lib/trackers";

/**
 * The tracker side, rolled up.
 *
 * One place that knows how stock, cost and profit are worked out, so the hub,
 * the purchases page and the order list cannot drift into three different
 * answers the way they could if each totalled things itself.
 */

/** A supplier order as the costing needs it. */
export type BuyForCosting = {
  id: string;
  shippingUsd: number;
  taxUsd: number;
  dutyTtd: number;
  invoiceTotalUsd: number | null;
  rate: number;
  boughtOn: Date;
  lines: { id: string; trackerId: string; quantity: number; unitCostUsd: number }[];
};

/** What each line of a supplier order works out at, keyed by line id. */
export function costedLines(buy: BuyForCosting) {
  return purchaseCosts({
    lines: buy.lines.map((l) => ({
      key: l.id,
      quantity: l.quantity,
      unitCostUsd: l.unitCostUsd,
    })),
    shippingUsd: buy.shippingUsd,
    taxUsd: buy.taxUsd,
    dutyTtd: buy.dutyTtd,
    invoiceTotalUsd: buy.invoiceTotalUsd,
    rate: buy.rate,
  });
}

/**
 * What one more of a device would cost, from the most recent order that
 * carried it. Null when it has never been bought.
 */
export function latestUnitCost(buys: BuyForCosting[], trackerId: string): number | null {
  const withIt = buys
    .filter((b) => b.lines.some((l) => l.trackerId === trackerId))
    .sort((a, b) => b.boughtOn.getTime() - a.boughtOn.getTime());
  if (withIt.length === 0) return null;

  const newest = withIt[0];
  const costs = costedLines(newest);
  const line = newest.lines.find((l) => l.trackerId === trackerId)!;
  return costs.lines.find((l) => l.key === line.id)?.unitTtd ?? null;
}

export type TrackerRow = {
  id: string;
  name: string;
  description: string | null;
  active: boolean;
  markupPct: number;
  /** A price decided outright, TT cents, or null to go on the mark-up. */
  priceTtd: number | null;
  /** Units in minus units out, cancelled orders ignored. */
  inStock: number;
  /** Landed cost a unit from the most recent order carrying it, TT cents. */
  lastUnitCostTtd: number | null;
  /**
   * What to charge, TT cents: the price you set, or cost plus the mark-up
   * when you have not set one. Null only when neither is known.
   */
  suggestedPriceTtd: number | null;
  /** What that price works out at as a mark-up on cost. Null if either is
   *  missing — there is nothing to measure against. */
  actualMarkupPct: number | null;
  /** TT cents tied up in what is still on the shelf. */
  stockValueTtd: number;
  buyCount: number;
};

const BUY_SHAPE = {
  id: true,
  shippingUsd: true,
  taxUsd: true,
  dutyTtd: true,
  invoiceTotalUsd: true,
  rate: true,
  boughtOn: true,
  lines: { select: { id: true, trackerId: true, quantity: true, unitCostUsd: true } },
} as const;

export async function trackerRows(): Promise<TrackerRow[]> {
  const db = await getDb();

  const [trackers, buys] = await Promise.all([
    db.tracker.findMany({
      orderBy: [{ active: "desc" }, { name: "asc" }],
      include: {
        buyLines: { select: { quantity: true } },
        items: { include: { order: { select: { status: true } } } },
      },
    }),
    db.trackerBuy.findMany({ select: BUY_SHAPE }),
  ]);

  return trackers.map((tracker) => {
    const lastUnitCostTtd = latestUnitCost(buys, tracker.id);
    const inStock = stockLeft(
      tracker.buyLines,
      tracker.items.map((i) => ({ quantity: i.quantity, status: i.order.status })),
    );

    return {
      id: tracker.id,
      name: tracker.name,
      description: tracker.description,
      active: tracker.active,
      markupPct: tracker.markupPct,
      priceTtd: tracker.priceTtd,
      inStock,
      lastUnitCostTtd,
      suggestedPriceTtd:
        tracker.priceTtd ??
        (lastUnitCostTtd === null ? null : priceWithMarkup(lastUnitCostTtd, tracker.markupPct)),
      actualMarkupPct:
        tracker.priceTtd === null || lastUnitCostTtd === null
          ? null
          : markupOf(lastUnitCostTtd, tracker.priceTtd),
      // Only stock actually on the shelf is worth anything; a negative count
      // means more was sold than recorded as bought, which is worth nothing.
      stockValueTtd: lastUnitCostTtd === null ? 0 : Math.max(inStock, 0) * lastUnitCostTtd,
      buyCount: buys.filter((b) => b.lines.some((l) => l.trackerId === tracker.id)).length,
    };
  });
}

export type TrackerTotals = {
  /** Profit on orders delivered and paid in full. */
  earned: number;
  /** Profit sitting in orders not yet delivered or not yet paid. */
  pending: number;
  /** TT cents billed on delivered orders and still not paid. */
  owed: number;
  /** TT cents taken on orders not yet handed over. */
  prepaid: number;
  stockValue: number;
  unitsInStock: number;
};

type OrderLike = {
  status: string;
  items: SoldLine[];
  payments: { amount: number }[];
};

export function rollUpTrackers(orders: OrderLike[], rows: TrackerRow[]): TrackerTotals {
  let earned = 0;
  let pending = 0;
  let owed = 0;
  let prepaid = 0;

  for (const order of orders) {
    if (order.status === "CANCELLED") continue;

    const { profit, revenue } = marginOf(order.items);
    const paid = order.payments.reduce((sum, p) => sum + p.amount, 0);

    if (isEarned(order)) {
      earned += profit;
    } else {
      pending += profit;
      if (order.status === "DELIVERED") owed += Math.max(revenue - paid, 0);
      else prepaid += Math.min(paid, revenue);
    }
  }

  return {
    earned,
    pending,
    owed,
    prepaid,
    stockValue: rows.reduce((sum, r) => sum + r.stockValueTtd, 0),
    unitsInStock: rows.reduce((sum, r) => sum + Math.max(r.inStock, 0), 0),
  };
}

export async function trackerOrdersWithTotals() {
  const db = await getDb();
  return db.trackerOrder.findMany({
    orderBy: [{ orderedAt: "desc" }, { createdAt: "desc" }],
    include: {
      customer: { select: { id: true, name: true, phone: true } },
      items: true,
      payments: { orderBy: { paidAt: "desc" } },
    },
  });
}
