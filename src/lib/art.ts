import { getDb } from "@/lib/scope";
import { totalsFor, type AreaTotals, type SoldLine } from "@/lib/earnings";

/**
 * The art side.
 *
 * Nothing here is stock and nothing has a list price. Every piece is painted
 * to order, so the price is settled on the piece, and the cost is whatever
 * the blank cost — often nothing at all, because the client brought the
 * bottle or the bag themselves.
 */

/** An order line as the profit arithmetic needs it. */
export function soldLineOf(item: {
  quantity: number;
  unitPriceTtd: number;
  materialsTtd: number;
  clientSupplied: boolean;
}): SoldLine {
  return {
    quantity: item.quantity,
    unitPriceTtd: item.unitPriceTtd,
    // Nothing was bought for a piece the client supplied the medium for, so
    // whatever is sitting in the materials column does not apply.
    unitCostTtd: item.clientSupplied ? 0 : item.materialsTtd,
  };
}

export async function artOrders() {
  const db = await getDb();
  return db.artOrder.findMany({
    orderBy: [{ orderedAt: "desc" }, { createdAt: "desc" }],
    include: {
      customer: { select: { id: true, name: true, phone: true } },
      items: { include: { piece: { select: { id: true, name: true } } } },
      payments: { orderBy: { paidAt: "desc" } },
    },
  });
}

type OrderWithItems = {
  status: string;
  reductionTtd?: number;
  items: {
    quantity: number;
    unitPriceTtd: number;
    materialsTtd: number;
    clientSupplied: boolean;
  }[];
  payments: { amount: number }[];
};

export function artTotals(orders: OrderWithItems[]): AreaTotals {
  return totalsFor(
    orders.map((order) => ({
      status: order.status,
      reductionTtd: order.reductionTtd ?? 0,
      items: order.items.map(soldLineOf),
      payments: order.payments,
    })),
  );
}
