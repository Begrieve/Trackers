import { formatMoney, parseMoney } from "./money";

/**
 * Something taken off an order's total.
 *
 * Read in one place so the three areas of the business ask for it the same
 * way and refuse it for the same reasons — a reduction on a painted glass is
 * the same idea as one on a scratched tracker.
 */

export type ReadReduction =
  | { ok: true; amount: number; reason: string | null }
  | { ok: false; error: string };

export function readReduction(input: {
  /** What was typed in the money box. Blank means nothing comes off. */
  amount: string;
  reason: string;
  /** What the order comes to at the prices on its lines, in TT cents. */
  subtotal: number;
}): ReadReduction {
  const typed = input.amount.trim();

  let amount = 0;
  if (typed) {
    try {
      amount = parseMoney(typed);
    } catch {
      return { ok: false, error: "Enter the amount like 25.00" };
    }
  }

  if (amount < 0) {
    return { ok: false, error: "Enter it as a plain amount — it gets taken off the total." };
  }
  if (amount > input.subtotal) {
    return {
      ok: false,
      error: `That is more than the order itself (${formatMoney(input.subtotal)}).`,
    };
  }

  // A figure with no reason behind it is the thing that is impossible to make
  // sense of a month later, which is the whole point of recording it here
  // instead of quietly editing the price.
  const reason = input.reason.trim();
  if (amount > 0 && !reason) {
    return { ok: false, error: "Say what it was for — \u201cone glass chipped\u201d." };
  }

  return { ok: true, amount, reason: amount > 0 ? reason : null };
}
