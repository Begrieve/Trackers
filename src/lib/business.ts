import { getDb } from "@/lib/scope";
import { getOrders } from "@/lib/queries";
import { costOfJar, unitCosts } from "@/lib/costing";
import { addAreas, totalsFor, type AreaTotals } from "@/lib/earnings";
import { artOrders, artTotals } from "@/lib/art";

/**
 * One business, three areas of income.
 *
 * Kimchi is cooked and weighed, trackers are imported and resold, art is
 * painted to order — but a profit is a profit, so all three are reduced to
 * the same four figures and added up. Every amount is TT cents.
 *
 * Worked out in one place so the dashboard can never disagree with the
 * section it is summarising.
 */

export type AreaKey = "kimchi" | "trackers" | "art";

export type Area = {
  key: AreaKey;
  label: string;
  icon: string;
  href: string;
  totals: AreaTotals;
  /** Orders not yet handed over, which is what needs doing in that area. */
  open: number;
};

export type Business = {
  areas: Area[];
  total: AreaTotals;
};

/**
 * Kimchi profit, costed the way the reports cost it: a jar carries its share
 * of what the cook it came from actually cost. A jar with no cook recorded
 * behind it costs nothing, which flatters the margin — the Reports page says
 * so in as many words, and this follows it rather than inventing a different
 * answer.
 */
async function kimchiTotals(): Promise<{ totals: AreaTotals; open: number }> {
  const db = await getDb();
  const [orders, batches] = await Promise.all([
    getOrders(),
    db.batch.findMany({
      select: {
        yields: { select: { varietyId: true, weightOz: true } },
        costs: { select: { amount: true } },
      },
    }),
  ]);

  const costs = unitCosts(batches);

  return {
    totals: totalsFor(
      orders.map((order) => ({
        status: order.status,
        reductionTtd: order.reductionTtd,
        items: order.items.map((item) => ({
          quantity: item.quantity,
          unitPriceTtd: item.unitPrice,
          unitCostTtd: item.varietyId
            ? costOfJar(costs.get(item.varietyId), item.jarWeightOz ?? 16)
            : 0,
        })),
        payments: order.payments,
      })),
    ),
    open: orders.filter((o) => o.status === "PENDING").length,
  };
}

async function trackerTotals(): Promise<{ totals: AreaTotals; open: number }> {
  const db = await getDb();
  const orders = await db.trackerOrder.findMany({
    select: {
      status: true,
      reductionTtd: true,
      items: { select: { quantity: true, unitPriceTtd: true, unitCostTtd: true } },
      payments: { select: { amount: true } },
    },
  });

  return {
    totals: totalsFor(orders),
    open: orders.filter((o) => o.status === "PENDING").length,
  };
}

async function artArea(): Promise<{ totals: AreaTotals; open: number }> {
  const orders = await artOrders();
  return {
    totals: artTotals(orders),
    open: orders.filter((o) => o.status === "PENDING").length,
  };
}

export async function businessSummary(): Promise<Business> {
  const [kimchi, trackers, art] = await Promise.all([
    kimchiTotals(),
    trackerTotals(),
    artArea(),
  ]);

  const areas: Area[] = [
    { key: "kimchi", label: "Kimchi", icon: "🥬", href: "/kimchi", ...kimchi },
    { key: "trackers", label: "Trackers", icon: "📡", href: "/trackers", ...trackers },
    { key: "art", label: "Art", icon: "🎨", href: "/art", ...art },
  ];

  return { areas, total: addAreas(areas.map((a) => a.totals)) };
}
