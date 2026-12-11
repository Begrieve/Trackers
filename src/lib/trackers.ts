/**
 * Trackers: bought in US dollars, sold in TT dollars.
 *
 * Two currencies and an exchange rate make this easy to get quietly wrong, so
 * the rules are few and strict:
 *
 *   - Every amount is whole cents, and US and TT cents never meet except
 *     through `rate`.
 *   - The rate is an integer too — TT cents per US dollar times 10,000, so
 *     6.80 is 68000. It multiplies through every figure after it, and a float
 *     would drift the way fractions of a pound would in a batch.
 *   - Landed cost means everything it took to get the thing here: the goods,
 *     the freight, and the duty paid on this side. Mark-up goes on top of
 *     that, never on the bare supplier price, or the "profit" is partly just
 *     the shipping bill coming back.
 */

export const RATE_SCALE = 10_000;

/** 6.80 becomes 68000. Throws rather than guess at something unreadable. */
export function parseRate(input: string): number {
  const text = input.trim().replace(/,/g, "");
  if (!/^\d*\.?\d+$/.test(text)) throw new Error("Enter a rate like 6.80");
  const rate = Math.round(Number(text) * RATE_SCALE);
  if (!Number.isFinite(rate) || rate <= 0) throw new Error("Enter a rate like 6.80");
  return rate;
}

/** 68000 becomes "6.80", always with at least two decimal places. */
export function formatRate(rate: number): string {
  const value = rate / RATE_SCALE;
  const trimmed = value.toFixed(4).replace(/0+$/, "");
  const [whole, decimals = ""] = trimmed.split(".");
  return `${whole}.${decimals.padEnd(2, "0")}`;
}

export function formatUsd(cents: number): string {
  const amount = (cents / 100).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `US$${amount}`;
}

export function formatTtd(cents: number): string {
  const amount = (cents / 100).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `TT$${amount}`;
}

/** US cents to TT cents at the given rate. */
export function usdToTtd(usdCents: number, rate: number): number {
  return Math.round((usdCents * rate) / RATE_SCALE);
}

export type BuyCosts = {
  quantity: number;
  unitCostUsd: number;
  shippingUsd: number;
  dutyTtd: number;
  rate: number;
};

// ── A whole vendor order ──────────────────────────────────────────────────

export type PurchaseLine = {
  /** Anything that identifies the line to the caller; not read here. */
  key: string;
  quantity: number;
  unitCostUsd: number;
};

export type PurchaseInput = {
  lines: PurchaseLine[];
  /** Freight on the whole order, in US cents. */
  shippingUsd: number;
  /** Tax the vendor charged on the whole order, in US cents. */
  taxUsd: number;
  /** Paid on this side in TT cents: duty, clearance, courier. */
  dutyTtd: number;
  /**
   * What the vendor actually charged, in US cents, when it differs from the
   * lines plus shipping plus tax. Null means the arithmetic is trusted as-is.
   * This is the catch-all for a handling fee or a card charge noticed only on
   * the statement — rather than leaving it off the books, or fudging a unit
   * price until the total happens to match.
   */
  invoiceTotalUsd: number | null;
  rate: number;
};

export type PurchaseLineCost = {
  key: string;
  quantity: number;
  /** US cents of goods on this line. */
  goodsUsd: number;
  /** TT cents of the whole landed cost that this line carries. */
  landedTtd: number;
  /** TT cents a unit. Zero on a line of nothing. */
  unitTtd: number;
};

export type PurchaseCosts = {
  goodsUsd: number;
  shippingUsd: number;
  taxUsd: number;
  /** Goods plus shipping plus tax, in US cents. */
  subtotalUsd: number;
  /** What is actually being paid in US cents: the override, or the subtotal. */
  invoiceUsd: number;
  /** Override less subtotal. Positive for a charge missed, negative for a
   *  discount. Zero when nothing was overridden. */
  adjustmentUsd: number;
  dutyTtd: number;
  /** Everything, landed, in TT cents. */
  totalTtd: number;
  units: number;
  lines: PurchaseLineCost[];
};

/**
 * Spread a total across lines in the given proportions without losing or
 * inventing a cent.
 *
 * Each line takes its floor, and the cents left over by rounding go one each
 * to the lines with the largest remainders. Dividing a total three ways and
 * quietly ending up a cent short is exactly the kind of thing that makes a
 * ledger stop agreeing with a bank statement.
 */
export function apportion(total: number, weights: number[]): number[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  if (weights.length === 0) return [];
  if (sum <= 0) {
    // Nothing to weigh by: split as evenly as the cents allow.
    const base = Math.floor(total / weights.length);
    const shares = weights.map(() => base);
    let left = total - base * weights.length;
    for (let i = 0; left > 0; i = (i + 1) % weights.length, left--) shares[i] += 1;
    return shares;
  }

  const exact = weights.map((w) => (total * w) / sum);
  const shares = exact.map(Math.floor);
  let left = total - shares.reduce((a, b) => a + b, 0);

  const order = exact
    .map((value, index) => ({ index, fraction: value - Math.floor(value) }))
    .sort((a, b) => b.fraction - a.fraction || a.index - b.index);

  for (let i = 0; left > 0; i = (i + 1) % order.length, left--) {
    shares[order[i].index] += 1;
  }
  return shares;
}

/**
 * What a whole vendor order cost, and what that makes each device cost.
 *
 * Shipping, tax and duty are charges on the order rather than on any one
 * device, so they are shared out in proportion to what each line is worth.
 * A line of US$200 of goods therefore carries more of the freight than a
 * line of US$20 — which is how an accountant would do it, and keeps a dear
 * item's margin honest rather than flattering it at a cheap one's expense.
 */
export function purchaseCosts(input: PurchaseInput): PurchaseCosts {
  const lines = input.lines.map((line) => ({
    key: line.key,
    quantity: Math.max(Math.trunc(line.quantity), 0),
    unitCostUsd: Math.max(line.unitCostUsd, 0),
  }));

  const goodsUsd = lines.reduce((sum, l) => sum + l.quantity * l.unitCostUsd, 0);
  const subtotalUsd = goodsUsd + input.shippingUsd + input.taxUsd;
  const invoiceUsd = input.invoiceTotalUsd ?? subtotalUsd;
  const adjustmentUsd = invoiceUsd - subtotalUsd;
  const totalTtd = usdToTtd(invoiceUsd, input.rate) + input.dutyTtd;

  // Weighted by what each line is worth; by unit count when the goods are
  // free, so a sample shipment still carries its freight somewhere.
  const byValue = lines.map((l) => l.quantity * l.unitCostUsd);
  const weights = goodsUsd > 0 ? byValue : lines.map((l) => l.quantity);
  const shares = apportion(totalTtd, weights);

  return {
    goodsUsd,
    shippingUsd: input.shippingUsd,
    taxUsd: input.taxUsd,
    subtotalUsd,
    invoiceUsd,
    adjustmentUsd,
    dutyTtd: input.dutyTtd,
    totalTtd,
    units: lines.reduce((sum, l) => sum + l.quantity, 0),
    lines: lines.map((line, i) => ({
      key: line.key,
      quantity: line.quantity,
      goodsUsd: line.quantity * line.unitCostUsd,
      landedTtd: shares[i] ?? 0,
      unitTtd: line.quantity > 0 ? Math.round((shares[i] ?? 0) / line.quantity) : 0,
    })),
  };
}

export type Landed = {
  /** What the supplier charged for the goods alone, in US cents. */
  goodsUsd: number;
  /** Goods plus freight, in US cents: what left your US account. */
  paidUsd: number;
  /** All of it in TT cents, duty on this side included. */
  totalTtd: number;
  /** TT cents a unit, which is what a sale is costed against. */
  unitTtd: number;
};

/**
 * What a purchase really cost, landed.
 *
 * Freight and duty are charges on the purchase as a whole, so they spread
 * evenly across the units it brought in. Buy ten and pay US$40 to ship them
 * and each one carries US$4 of that, whatever the supplier's price was.
 */
export function landedCost(buy: BuyCosts): Landed {
  const quantity = Math.max(Math.trunc(buy.quantity), 0);
  const goodsUsd = buy.unitCostUsd * quantity;
  const paidUsd = goodsUsd + buy.shippingUsd;
  const totalTtd = usdToTtd(paidUsd, buy.rate) + buy.dutyTtd;
  const unitTtd = quantity > 0 ? Math.round(totalTtd / quantity) : 0;
  return { goodsUsd, paidUsd, totalTtd, unitTtd };
}

/** What to charge: landed cost plus the mark-up, in TT cents. */
export function priceWithMarkup(unitCostTtd: number, markupPct: number): number {
  return Math.round((unitCostTtd * (100 + markupPct)) / 100);
}

/**
 * The mark-up a price actually represents, as a percentage of cost, to one
 * decimal place. Null when there is no cost to measure against, because an
 * infinite mark-up is not a useful thing to print.
 */
export function markupOf(unitCostTtd: number, unitPriceTtd: number): number | null {
  if (unitCostTtd <= 0) return null;
  return Math.round(((unitPriceTtd - unitCostTtd) / unitCostTtd) * 1000) / 10;
}

export type SoldLine = { quantity: number; unitPriceTtd: number; unitCostTtd: number };

export type Margin = {
  /** TT cents billed. */
  revenue: number;
  /** TT cents those units cost, landed. */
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

export type ResaleLine = { quantity: number; unitCostTtd: number; markupPct: number };

/**
 * What a shelf of devices would bring in if every one of them sold at its
 * mark-up, and what is in it for you.
 *
 * A forecast, not a result: nothing here has been sold. It answers "what is
 * this order worth to me once it is all gone", which is the question in front
 * of you when the box arrives and you have to put prices on things.
 */
export function resaleValue(lines: ResaleLine[]): Margin {
  return marginOf(
    lines.map((line) => ({
      quantity: line.quantity,
      unitCostTtd: line.unitCostTtd,
      unitPriceTtd: priceWithMarkup(line.unitCostTtd, line.markupPct),
    })),
  );
}

/**
 * Profit is counted when the thing has gone out *and* the money has come in.
 *
 * Either one alone is a promise: a tracker handed over unpaid is a debt, and
 * cash taken for something still in the box is owed in goods. Only when both
 * have happened has anything actually been earned.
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

/** Units bought, less units sold on orders that were not cancelled. */
export function stockLeft(
  bought: { quantity: number }[],
  sold: { quantity: number; status: string }[],
): number {
  const inCount = bought.reduce((sum, b) => sum + b.quantity, 0);
  const outCount = sold
    .filter((s) => s.status !== "CANCELLED")
    .reduce((sum, s) => sum + s.quantity, 0);
  return inCount - outCount;
}
