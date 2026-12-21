import Link from "next/link";
import { EmptyState, SectionHeading, StatCard } from "@/components/ui";
import { formatDate } from "@/lib/money";
import { formatTtd, isEarned, marginOf } from "@/lib/trackers";
import { trackerOrdersWithTotals } from "@/lib/tracker-queries";

export const dynamic = "force-dynamic";

/** Where an order stands, in the words you would use about it. */
function standing(order: {
  status: string;
  items: { quantity: number; unitPriceTtd: number; unitCostTtd: number }[];
  payments: { amount: number }[];
  reductionTtd: number;
}) {
  if (order.status === "CANCELLED") return { label: "Cancelled", tone: "bg-surface-2 text-fg-muted ring-line" };

  const { revenue } = marginOf(order.items, order.reductionTtd);
  const paid = order.payments.reduce((sum, p) => sum + p.amount, 0);
  const owed = revenue - paid;

  if (isEarned(order)) return { label: "Done", tone: "bg-success-soft text-success-fg ring-success-line" };
  if (order.status === "DELIVERED") {
    return { label: `Owes ${formatTtd(owed)}`, tone: "bg-danger-soft text-danger ring-danger-line" };
  }
  if (paid > 0) {
    return { label: "Paid, not handed over", tone: "bg-info-soft text-info-fg ring-info-line" };
  }
  return { label: "Open", tone: "bg-surface-2 text-fg-muted ring-line" };
}

export default async function TrackerOrdersPage() {
  const orders = await trackerOrdersWithTotals();

  const earned = orders
    .filter(isEarned)
    .reduce((sum, o) => sum + marginOf(o.items, o.reductionTtd).profit, 0);
  const open = orders.filter((o) => o.status === "PENDING");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/trackers" className="text-sm font-medium text-fg-muted hover:text-fg">
            ← Trackers
          </Link>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-fg">Tracker orders</h1>
        </div>
        <Link href="/trackers/orders/new" className="btn-primary">
          + New order
        </Link>
      </div>

      {/* Two across on a phone: a TT$ figure at this size will not fit three. */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <StatCard label="Orders" value={String(orders.length)} />
        <StatCard label="Still open" value={String(open.length)} hint="Not handed over" />
        <StatCard
          label="Profit earned"
          value={formatTtd(earned)}
          hint="Delivered and paid"
          tone={earned >= 0 ? "emerald" : "rose"}
        />
      </section>

      <section>
        <SectionHeading title="Every order" subtitle="Newest first" />
        {orders.length === 0 ? (
          <EmptyState>
            No tracker orders yet.{" "}
            <Link href="/trackers/orders/new" className="font-semibold text-danger underline">
              Start one
            </Link>
            .
          </EmptyState>
        ) : (
          <div className="card divide-y divide-line">
            {orders.map((order) => {
              const { revenue, profit } = marginOf(order.items, order.reductionTtd);
              const state = standing(order);
              const units = order.items.reduce((sum, i) => sum + i.quantity, 0);

              return (
                <Link
                  key={order.id}
                  href={`/trackers/orders/${order.id}`}
                  className="flex items-center justify-between gap-3 p-4 transition hover:bg-surface-2"
                >
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2">
                      <span className="truncate font-semibold text-fg">{order.customer.name}</span>
                      <span className={`pill ${state.tone}`}>{state.label}</span>
                    </p>
                    <p className="mt-0.5 truncate text-sm text-fg-muted">
                      {units} {units === 1 ? "unit" : "units"} ·{" "}
                      {order.items.map((i) => i.name).join(", ")} · {formatDate(order.orderedAt)}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-bold tabular-nums text-fg">{formatTtd(revenue)}</p>
                    {order.status === "CANCELLED" ? null : (
                      <p
                        className={`text-sm font-semibold tabular-nums ${
                          profit >= 0 ? "text-success" : "text-danger"
                        }`}
                      >
                        {formatTtd(profit)} profit
                      </p>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
