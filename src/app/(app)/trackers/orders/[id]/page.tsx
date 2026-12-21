import Link from "next/link";
import { notFound } from "next/navigation";

import { getDb } from "@/lib/scope";
import { EmptyState, StatCard } from "@/components/ui";
import { formatDate, toDateInputValue } from "@/lib/money";
import { methodLabel } from "@/lib/payment-methods";
import { formatTtd, isEarned, marginOf, markupOf } from "@/lib/trackers";
import {
  deleteTrackerOrder,
  removeTrackerPayment,
  setTrackerOrderReduction,
  setTrackerOrderStatus,
} from "@/actions/trackers";
import { ReductionForm } from "@/components/reduction-form";
import { TrackerPaymentForm } from "./payment-form";

export const dynamic = "force-dynamic";

export default async function TrackerOrderPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const db = await getDb();
  const { id } = await params;

  const order = await db.trackerOrder.findUnique({
    where: { id },
    include: {
      customer: true,
      items: { include: { buy: { select: { id: true, reference: true, boughtOn: true } } } },
      payments: { orderBy: { paidAt: "desc" } },
    },
  });
  if (!order) notFound();

  const { subtotal, reduction, revenue, cost, profit, marginPct } = marginOf(
    order.items,
    order.reductionTtd,
  );
  const paid = order.payments.reduce((sum, p) => sum + p.amount, 0);
  const owed = Math.max(revenue - paid, 0);
  const earned = isEarned(order);
  const cancelled = order.status === "CANCELLED";

  return (
    <div className="space-y-6">
      <div>
        <Link href="/trackers/orders" className="text-sm font-medium text-fg-muted hover:text-fg">
          ← Tracker orders
        </Link>
        <div className="mt-1 flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold tracking-tight text-fg">{order.customer.name}</h1>
          {cancelled ? (
            <span className="pill bg-surface-2 text-fg-muted ring-line">Cancelled</span>
          ) : earned ? (
            <span className="pill bg-success-soft text-success-fg ring-success-line">
              Delivered and paid
            </span>
          ) : order.status === "DELIVERED" ? (
            <span className="pill bg-danger-soft text-danger ring-danger-line">
              Delivered — owes {formatTtd(owed)}
            </span>
          ) : (
            <span className="pill bg-surface-2 text-fg-muted ring-line">Not handed over yet</span>
          )}
        </div>
        <p className="mt-1 text-sm text-fg-muted">
          Ordered {formatDate(order.orderedAt)}
          {order.dueAt && !order.deliveredAt ? ` · wanted by ${formatDate(order.dueAt)}` : ""}
          {order.deliveredAt ? ` · delivered ${formatDate(order.deliveredAt)}` : ""}
          {order.customer.phone ? (
            <>
              {" · "}
              <a href={`tel:${order.customer.phone}`} className="font-medium text-brand hover:underline">
                {order.customer.phone}
              </a>
            </>
          ) : null}
        </p>
        {order.notes ? <p className="mt-2 text-sm text-fg-muted">{order.notes}</p> : null}
      </div>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Billed" value={formatTtd(revenue)} />
        <StatCard label="Paid" value={formatTtd(paid)} tone={paid > 0 ? "emerald" : "neutral"} />
        <StatCard
          label="Still owed"
          value={formatTtd(cancelled ? 0 : owed)}
          tone={!cancelled && owed > 0 ? "rose" : "neutral"}
        />
        <StatCard
          label={earned ? "Profit earned" : "Profit if paid"}
          value={formatTtd(profit)}
          hint={
            cancelled
              ? "Cancelled"
              : earned
                ? marginPct === null
                  ? undefined
                  : `${marginPct}% margin`
                : "Counts once delivered and paid"
          }
          tone={cancelled ? "neutral" : profit >= 0 ? "emerald" : "rose"}
        />
      </section>

      {!cancelled ? (
        <section className="flex flex-wrap gap-2">
          {order.status !== "DELIVERED" ? (
            <form action={setTrackerOrderStatus}>
              <input type="hidden" name="id" value={order.id} />
              <input type="hidden" name="status" value="DELIVERED" />
              <button type="submit" className="btn-secondary">
                Mark handed over
              </button>
            </form>
          ) : (
            <form action={setTrackerOrderStatus}>
              <input type="hidden" name="id" value={order.id} />
              <input type="hidden" name="status" value="PENDING" />
              <button type="submit" className="btn-secondary">
                Not handed over after all
              </button>
            </form>
          )}
          <form action={setTrackerOrderStatus}>
            <input type="hidden" name="id" value={order.id} />
            <input type="hidden" name="status" value="CANCELLED" />
            <button type="submit" className="btn-secondary">
              Cancel order
            </button>
          </form>
        </section>
      ) : (
        <section>
          <form action={setTrackerOrderStatus}>
            <input type="hidden" name="id" value={order.id} />
            <input type="hidden" name="status" value="PENDING" />
            <button type="submit" className="btn-secondary">
              Reopen this order
            </button>
          </form>
        </section>
      )}

      <section className="card p-4">
        <h2 className="mb-3 font-bold text-fg">What they are buying</h2>
        <ul className="divide-y divide-line">
          {order.items.map((item) => {
            const pct = markupOf(item.unitCostTtd, item.unitPriceTtd);
            const lineProfit = item.quantity * (item.unitPriceTtd - item.unitCostTtd);
            return (
              <li key={item.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="font-semibold text-fg">
                    {item.quantity} × {item.name}
                  </p>
                  <p className="mt-0.5 text-sm text-fg-muted">
                    {formatTtd(item.unitPriceTtd)} each · cost {formatTtd(item.unitCostTtd)}
                    {pct === null ? "" : ` · ${pct}% mark-up`}
                  </p>
                  {item.buy ? (
                    <p className="mt-0.5 text-xs text-fg-subtle">
                      from the purchase of {formatDate(item.buy.boughtOn)}
                      {item.buy.reference ? ` · ${item.buy.reference}` : ""}
                    </p>
                  ) : (
                    <p className="mt-0.5 text-xs text-fg-subtle">ordered in for this sale</p>
                  )}
                </div>
                <div className="shrink-0 text-right">
                  <p className="font-bold tabular-nums text-fg">
                    {formatTtd(item.quantity * item.unitPriceTtd)}
                  </p>
                  <p
                    className={`text-sm font-semibold tabular-nums ${
                      lineProfit >= 0 ? "text-success" : "text-danger"
                    }`}
                  >
                    {formatTtd(lineProfit)} profit
                    {reduction > 0 ? " before what came off" : ""}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>

        <div className="mt-3 space-y-1 border-t border-line pt-3 text-sm">
          <div className="flex justify-between gap-3">
            <span className="text-fg-muted">Cost of the units</span>
            <span className="tabular-nums text-fg">{formatTtd(cost)}</span>
          </div>
          {reduction > 0 ? (
            <>
              <div className="flex justify-between gap-3">
                <span className="text-fg-muted">At the prices on the lines</span>
                <span className="tabular-nums text-fg">{formatTtd(subtotal)}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-fg-muted">
                  Taken off{order.reductionReason ? ` — ${order.reductionReason}` : ""}
                </span>
                <span className="tabular-nums text-danger">−{formatTtd(reduction)}</span>
              </div>
            </>
          ) : null}
          <div className="flex justify-between gap-3">
            <span className="font-semibold text-fg">Billed</span>
            <span className="font-bold tabular-nums text-fg">{formatTtd(revenue)}</span>
          </div>
        </div>
      </section>

      <section className="card p-4">
        <ReductionForm
          orderId={order.id}
          subtotal={subtotal}
          reductionTtd={order.reductionTtd}
          reductionReason={order.reductionReason}
          action={setTrackerOrderReduction}
          placeholder="one came scratched"
        />
      </section>

      <section className="card p-4">
        <h2 className="mb-1 font-bold text-fg">Payments</h2>
        <p className="mb-3 text-sm text-fg-muted">
          {cancelled
            ? "This order is cancelled."
            : owed > 0
              ? `${formatTtd(owed)} still to collect.`
              : "Paid in full."}
        </p>

        {order.payments.length === 0 ? (
          <EmptyState>Nothing paid yet.</EmptyState>
        ) : (
          <ul className="mb-4 divide-y divide-line">
            {order.payments.map((payment) => (
              <li key={payment.id} className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-fg">{formatTtd(payment.amount)}</p>
                  <p className="text-xs text-fg-muted">
                    {methodLabel(payment.method)} · {formatDate(payment.paidAt)}
                    {payment.note ? ` · ${payment.note}` : ""}
                  </p>
                </div>
                <form action={removeTrackerPayment} className="shrink-0">
                  <input type="hidden" name="id" value={payment.id} />
                  <input type="hidden" name="orderId" value={order.id} />
                  <button
                    type="submit"
                    className="rounded-lg px-2 py-1 text-xs font-semibold text-fg-subtle hover:bg-danger-soft hover:text-danger"
                  >
                    Undo
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}

        {cancelled ? null : (
          <TrackerPaymentForm
            orderId={order.id}
            suggested={owed}
            defaultPaidAt={toDateInputValue(new Date())}
          />
        )}
      </section>

      <section className="card border-danger-line p-4">
        <form action={deleteTrackerOrder} className="flex flex-wrap items-center justify-between gap-3">
          <input type="hidden" name="id" value={order.id} />
          <div>
            <p className="font-semibold text-fg">Delete this order</p>
            <p className="text-sm text-fg-muted">
              Gone for good, payments and all. Cancelling keeps the record.
            </p>
          </div>
          <button type="submit" className="btn-secondary text-danger">
            Delete
          </button>
        </form>
      </section>
    </div>
  );
}
