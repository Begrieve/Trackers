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
