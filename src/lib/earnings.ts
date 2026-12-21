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
  /** TT cents the lines come to at the prices they were sold at. */
  subtotal: number;
  /** TT cents taken off that, never more than the subtotal itself. */
  reduction: number;
  /** TT cents actually billed: the subtotal less the reduction. */
  revenue: number;
  /** TT cents those units cost. */
  cost: number;
  profit: number;
  /** Profit as a share of revenue, to one decimal. Null when nothing sold. */
  marginPct: number | null;
};

/** What the lines come to before anything is taken off. */
export function subtotalOf(lines: SoldLine[]): number {
  return lines.reduce((sum, l) => sum + l.quantity * l.unitPriceTtd, 0);
}

/**
 * Something knocked off the total — a chipped glass handed over cheaper, a
 * scratched device, a discount for a good customer.
 *
 * It is kept apart from the prices on the lines on purpose: the piece was
 * still worth what it was worth, and in a month's time the reason the
 * customer paid less is worth more than a quietly edited price. Profit then
 * follows the money actually charged, so an order reduced and paid still
 * settles instead of sitting forever a few dollars short.
 *
 * Never more than the order itself, and never negative: a reduction is money
 * off, not an extra charge dressed up as one.
 */
export function reductionOn(lines: SoldLine[], reduction = 0): number {
  return Math.min(Math.max(reduction, 0), subtotalOf(lines));
}

/** TT cents actually billed, once any reduction is taken off. */
export function billedOf(lines: SoldLine[], reduction = 0): number {
  return subtotalOf(lines) - reductionOn(lines, reduction);
}

export function marginOf(lines: SoldLine[], reduction = 0): Margin {
  const subtotal = subtotalOf(lines);
  const taken = reductionOn(lines, reduction);
  const revenue = subtotal - taken;
  const cost = lines.reduce((sum, l) => sum + l.quantity * l.unitCostTtd, 0);
  const profit = revenue - cost;
  return {
    subtotal,
    reduction: taken,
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
  /** TT cents knocked off the total, if anything was. */
  reductionTtd?: number;
}): boolean {
  if (order.status !== "DELIVERED") return false;
  const billed = billedOf(order.items, order.reductionTtd ?? 0);
  const paid = order.payments.reduce((sum, p) => sum + p.amount, 0);
  return billed > 0 && paid >= billed;
}

export type AreaTotals = {
  /**
   * Money actually received, whatever stage the order is at. Cash in hand,
   * which is the figure that gives a profit its sense of scale: TT$220 earned
   * reads differently against TT$250 taken than against TT$5,000.
   *
   * Cancelled orders are skipped, the same way the kimchi ledger skips them.
   */
  collected: number;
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
  /** TT cents knocked off the total, if anything was. */
  reductionTtd?: number;
};

/**
 * One area's standing: what it has earned, what is still promised, and what
 * is owed in each direction.
 */
export function totalsFor(orders: OrderLike[]): AreaTotals {
  let collected = 0;
  let earned = 0;
  let pending = 0;
  let owed = 0;
  let prepaid = 0;

  for (const order of orders) {
    if (order.status === "CANCELLED") continue;

    const { profit, revenue } = marginOf(order.items, order.reductionTtd ?? 0);
    const paid = order.payments.reduce((sum, p) => sum + p.amount, 0);
    collected += paid;

    if (isEarned(order)) {
      earned += profit;
    } else {
      pending += profit;
      if (order.status === "DELIVERED") owed += Math.max(revenue - paid, 0);
      else prepaid += Math.min(paid, revenue);
    }
  }

  return { collected, earned, pending, owed, prepaid };
}

/** Several areas added up. The same shape, so it renders the same way. */
export function addAreas(areas: AreaTotals[]): AreaTotals {
  return areas.reduce<AreaTotals>(
    (sum, a) => ({
      collected: sum.collected + a.collected,
      earned: sum.earned + a.earned,
      pending: sum.pending + a.pending,
      owed: sum.owed + a.owed,
      prepaid: sum.prepaid + a.prepaid,
    }),
    { collected: 0, earned: 0, pending: 0, owed: 0, prepaid: 0 },
  );
}
