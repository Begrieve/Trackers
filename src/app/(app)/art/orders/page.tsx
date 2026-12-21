import Link from "next/link";
import { EmptyState, SectionHeading, StatCard } from "@/components/ui";
import { formatDate, formatMoney } from "@/lib/money";
import { isEarned, marginOf } from "@/lib/earnings";
import { artOrders, soldLineOf } from "@/lib/art";

export const dynamic = "force-dynamic";

type Standing = { label: string; tone: string };

/** Where a commission stands, in the words you would use about it. */
function standing(revenue: number, paid: number, status: string, earned: boolean): Standing {
  if (status === "CANCELLED") {
    return { label: "Cancelled", tone: "bg-surface-2 text-fg-muted ring-line" };
  }
  if (earned) return { label: "Done", tone: "bg-success-soft text-success-fg ring-success-line" };
  if (status === "DELIVERED") {
    return {
      label: `Owes ${formatMoney(revenue - paid)}`,
      tone: "bg-danger-soft text-danger ring-danger-line",
    };
  }
  if (paid > 0) return { label: "Paid, still to make", tone: "bg-info-soft text-info-fg ring-info-line" };
  return { label: "To make", tone: "bg-surface-2 text-fg-muted ring-line" };
}

export default async function ArtOrdersPage() {
  const orders = await artOrders();

  const shaped = orders.map((order) => {
    const lines = order.items.map(soldLineOf);
    const { revenue, profit } = marginOf(lines, order.reductionTtd);
    const paid = order.payments.reduce((sum, p) => sum + p.amount, 0);
    const earned = isEarned({
      status: order.status,
      items: lines,
      payments: order.payments,
      reductionTtd: order.reductionTtd,
    });
    return { order, revenue, profit, paid, earned };
  });

  const earnedTotal = shaped.filter((s) => s.earned).reduce((sum, s) => sum + s.profit, 0);
  const open = shaped.filter((s) => s.order.status === "PENDING").length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/art" className="text-sm font-medium text-fg-muted hover:text-fg">
            ← Art
          </Link>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-fg">Commissions</h1>
        </div>
        <Link href="/art/orders/new" className="btn-primary">
          + New commission
        </Link>
      </div>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <StatCard label="Commissions" value={String(orders.length)} />
        <StatCard label="Still to make" value={String(open)} hint="Not handed over" />
        <StatCard
          label="Profit earned"
          value={formatMoney(earnedTotal)}
          hint="Handed over and paid"
          tone={earnedTotal >= 0 ? "emerald" : "rose"}
        />
      </section>

      <section>
        <SectionHeading title="Every commission" subtitle="Newest first" />
        {orders.length === 0 ? (
          <EmptyState>
            Nothing commissioned yet.{" "}
            <Link href="/art/orders/new" className="font-semibold text-danger underline">
              Start one
            </Link>
            .
          </EmptyState>
        ) : (
          <div className="card divide-y divide-line">
            {shaped.map(({ order, revenue, profit, paid, earned }) => {
              const state = standing(revenue, paid, order.status, earned);
              const what = order.items
                .map((i) => i.detail || `${i.quantity} × ${i.name}`)
                .join(", ");

              return (
                <Link
                  key={order.id}
                  href={`/art/orders/${order.id}`}
                  className="flex items-center justify-between gap-3 p-4 transition hover:bg-surface-2"
                >
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2">
                      <span className="truncate font-semibold text-fg">{order.customer.name}</span>
                      <span className={`pill ${state.tone}`}>{state.label}</span>
                    </p>
                    <p className="mt-0.5 truncate text-sm text-fg-muted">
                      {what} · {formatDate(order.orderedAt)}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-bold tabular-nums text-fg">{formatMoney(revenue)}</p>
                    {order.status === "CANCELLED" ? null : (
                      <p
                        className={`text-sm font-semibold tabular-nums ${
                          profit >= 0 ? "text-success" : "text-danger"
                        }`}
                      >
                        {formatMoney(profit)} profit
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
