/**
 * What an order is worth, and when it counts.
 *
 * Shared by every area of the business, because the answer should not depend
 * on whether the thing sold was a jar, a tracker or a painted bottle. Three
 * copies of this arithmetic would be three chances for the dashboard to
 * disagree with the section it is summarising.
 *
 * Everything is TT cents.
 */

export type SoldLine = {
  quantity: number;
  unitPriceTtd: number;
  /** What those units cost you. Zero where nothing was bought to make them. */
  unitCostTtd: number;
};

export type Margin = {
  /** TT cents billed. */
  revenue: number;
  /** TT cents those units cost. */
  cost: number;
  profit: number;
  /** Profit as a share of revenue, to one decimal. Null when nothing sold. */
  marginPct: number | null;
};

export function marginOf(lines: SoldLine[]): Margin {
  const revenue = lines.reduce((sum, l) => sum + l.quantity * l.unitPriceTtd, 0);
  const cost = lines.reduce((sum, l) => sum + l.quantity * l.unitCostTtd, 0);
  const profit = revenue - cost;
  return {
    revenue,
    cost,
    profit,
    marginPct: revenue > 0 ? Math.round((profit / revenue) * 1000) / 10 : null,
  };
}

/**
 * Profit is counted when the thing has gone out *and* the money has come in.
 *
 * Either one alone is a promise: something handed over unpaid is a debt, and
 * cash taken for something not yet made is owed in goods. Only when both have
 * happened has anything actually been earned.
 */
export function isEarned(order: {
  status: string;
  items: SoldLine[];
  payments: { amount: number }[];
}): boolean {
  if (order.status !== "DELIVERED") return false;
  const billed = order.items.reduce((sum, l) => sum + l.quantity * l.unitPriceTtd, 0);
  const paid = order.payments.reduce((sum, p) => sum + p.amount, 0);
  return billed > 0 && paid >= billed;
}

export type AreaTotals = {
  /** Profit on orders delivered and paid in full. */
  earned: number;
  /** Profit sitting in orders not delivered, or not paid. */
  pending: number;
  /** TT cents billed on delivered orders and still not paid. */
  owed: number;
  /** TT cents taken on orders not yet handed over. */
  prepaid: number;
};

type OrderLike = {
  status: string;
  items: SoldLine[];
  payments: { amount: number }[];
};

/**
 * One area's standing: what it has earned, what is still promised, and what
 * is owed in each direction.
 */
export function totalsFor(orders: OrderLike[]): AreaTotals {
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

  return { earned, pending, owed, prepaid };
}

/** Several areas added up. The same shape, so it renders the same way. */
export function addAreas(areas: AreaTotals[]): AreaTotals {
  return areas.reduce<AreaTotals>(
    (sum, a) => ({
      earned: sum.earned + a.earned,
      pending: sum.pending + a.pending,
      owed: sum.owed + a.owed,
      prepaid: sum.prepaid + a.prepaid,
    }),
    { earned: 0, pending: 0, owed: 0, prepaid: 0 },
  );
}
