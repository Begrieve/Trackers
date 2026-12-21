import Link from "next/link";
import { notFound } from "next/navigation";

import { getDb } from "@/lib/scope";
import { EmptyState, StatCard } from "@/components/ui";
import { formatDate, formatMoney, toDateInputValue } from "@/lib/money";
import { methodLabel } from "@/lib/payment-methods";
import { isEarned, marginOf } from "@/lib/earnings";
import { soldLineOf } from "@/lib/art";
import {
  deleteArtOrder,
  removeArtPayment,
  setArtOrderReduction,
  setArtOrderStatus,
} from "@/actions/art";
import { ReductionForm } from "@/components/reduction-form";
import { ArtPaymentForm } from "./payment-form";

export const dynamic = "force-dynamic";

export default async function ArtOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const db = await getDb();
  const { id } = await params;

  const order = await db.artOrder.findUnique({
    where: { id },
    include: {
      customer: true,
      items: { include: { piece: { select: { name: true } } } },
      payments: { orderBy: { paidAt: "desc" } },
    },
  });
  if (!order) notFound();

  const lines = order.items.map(soldLineOf);
  const { subtotal, reduction, revenue, cost, profit, marginPct } = marginOf(
    lines,
    order.reductionTtd,
  );
  const paid = order.payments.reduce((sum, p) => sum + p.amount, 0);
  const owed = Math.max(revenue - paid, 0);
  const earned = isEarned({
    status: order.status,
    items: lines,
    payments: order.payments,
    reductionTtd: order.reductionTtd,
  });
  const cancelled = order.status === "CANCELLED";

  return (
    <div className="space-y-6">
      <div>
        <Link href="/art/orders" className="text-sm font-medium text-fg-muted hover:text-fg">
          ← Commissions
        </Link>
        <div className="mt-1 flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold tracking-tight text-fg">{order.customer.name}</h1>
          {cancelled ? (
            <span className="pill bg-surface-2 text-fg-muted ring-line">Cancelled</span>
          ) : earned ? (
            <span className="pill bg-success-soft text-success-fg ring-success-line">
              Handed over and paid
            </span>
          ) : order.status === "DELIVERED" ? (
            <span className="pill bg-danger-soft text-danger ring-danger-line">
              Handed over — owes {formatMoney(owed)}
            </span>
          ) : (
            <span className="pill bg-surface-2 text-fg-muted ring-line">Still to make</span>
          )}
        </div>
        <p className="mt-1 text-sm text-fg-muted">
          Ordered {formatDate(order.orderedAt)}
          {order.dueAt && !order.deliveredAt ? ` · wanted by ${formatDate(order.dueAt)}` : ""}
          {order.deliveredAt ? ` · handed over ${formatDate(order.deliveredAt)}` : ""}
          {order.customer.phone ? (
            <>
              {" · "}
              <a
                href={`tel:${order.customer.phone}`}
                className="font-medium text-brand hover:underline"
              >
                {order.customer.phone}
              </a>
            </>
          ) : null}
        </p>
        {order.notes ? <p className="mt-2 text-sm text-fg-muted">{order.notes}</p> : null}
      </div>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Billed" value={formatMoney(revenue)} />
        <StatCard label="Paid" value={formatMoney(paid)} tone={paid > 0 ? "emerald" : "neutral"} />
        <StatCard
          label="Still owed"
          value={formatMoney(cancelled ? 0 : owed)}
          tone={!cancelled && owed > 0 ? "rose" : "neutral"}
        />
        <StatCard
          label={earned ? "Profit earned" : "Profit if paid"}
          value={formatMoney(profit)}
          hint={
            cancelled
              ? "Cancelled"
              : earned
                ? marginPct === null
                  ? undefined
                  : `${marginPct}% margin`
                : "Counts once handed over and paid"
          }
          tone={cancelled ? "neutral" : profit >= 0 ? "emerald" : "rose"}
        />
      </section>

      {!cancelled ? (
        <section className="flex flex-wrap gap-2">
          {order.status !== "DELIVERED" ? (
            <form action={setArtOrderStatus}>
              <input type="hidden" name="id" value={order.id} />
              <input type="hidden" name="status" value="DELIVERED" />
              <button type="submit" className="btn-secondary">
                Mark handed over
              </button>
            </form>
          ) : (
            <form action={setArtOrderStatus}>
              <input type="hidden" name="id" value={order.id} />
              <input type="hidden" name="status" value="PENDING" />
              <button type="submit" className="btn-secondary">
                Not handed over after all
              </button>
            </form>
          )}
          <form action={setArtOrderStatus}>
            <input type="hidden" name="id" value={order.id} />
            <input type="hidden" name="status" value="CANCELLED" />
            <button type="submit" className="btn-secondary">
              Cancel order
            </button>
          </form>
        </section>
      ) : (
        <section>
          <form action={setArtOrderStatus}>
            <input type="hidden" name="id" value={order.id} />
            <input type="hidden" name="status" value="PENDING" />
            <button type="submit" className="btn-secondary">
              Reopen this order
            </button>
          </form>
        </section>
      )}

      <section className="card p-4">
        <h2 className="mb-3 font-bold text-fg">The pieces</h2>
        <ul className="divide-y divide-line">
          {order.items.map((item) => {
            const materials = item.clientSupplied ? 0 : item.materialsTtd;
            const lineProfit = item.quantity * (item.unitPriceTtd - materials);
            return (
              <li key={item.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="font-semibold text-fg">
                    {item.quantity > 1 ? `${item.quantity} × ` : ""}
                    {item.detail || item.name}
                  </p>
                  <p className="mt-0.5 text-sm text-fg-muted">
                    {item.detail ? `${item.name} · ` : ""}
                    {formatMoney(item.unitPriceTtd)} each
                    {item.clientSupplied
                      ? " · client brought their own"
                      : materials > 0
                        ? ` · blank cost ${formatMoney(materials)}`
                        : " · nothing bought for it"}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="font-bold tabular-nums text-fg">
                    {formatMoney(item.quantity * item.unitPriceTtd)}
                  </p>
                  <p
                    className={`text-sm font-semibold tabular-nums ${
                      lineProfit >= 0 ? "text-success" : "text-danger"
                    }`}
                  >
                    {formatMoney(lineProfit)} profit
                    {reduction > 0 ? " before what came off" : ""}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>

        <div className="mt-3 space-y-1 border-t border-line pt-3 text-sm">
          <div className="flex justify-between gap-3">
            <span className="text-fg-muted">What the blanks cost</span>
            <span className="tabular-nums text-fg">{formatMoney(cost)}</span>
          </div>
          {reduction > 0 ? (
            <>
              <div className="flex justify-between gap-3">
                <span className="text-fg-muted">At the prices on the pieces</span>
                <span className="tabular-nums text-fg">{formatMoney(subtotal)}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-fg-muted">
                  Taken off{order.reductionReason ? ` — ${order.reductionReason}` : ""}
                </span>
                <span className="tabular-nums text-danger">−{formatMoney(reduction)}</span>
              </div>
            </>
          ) : null}
          <div className="flex justify-between gap-3">
            <span className="font-semibold text-fg">Billed</span>
            <span className="font-bold tabular-nums text-fg">{formatMoney(revenue)}</span>
          </div>
        </div>
      </section>

      <section className="card p-4">
        <ReductionForm
          orderId={order.id}
          subtotal={subtotal}
          reductionTtd={order.reductionTtd}
          reductionReason={order.reductionReason}
          action={setArtOrderReduction}
        />
      </section>

      <section className="card p-4">
        <h2 className="mb-1 font-bold text-fg">Payments</h2>
        <p className="mb-3 text-sm text-fg-muted">
          {cancelled
            ? "This order is cancelled."
            : owed > 0
              ? `${formatMoney(owed)} still to collect.`
              : "Paid in full."}
        </p>

        {order.payments.length === 0 ? (
          <EmptyState>Nothing paid yet.</EmptyState>
        ) : (
          <ul className="mb-4 divide-y divide-line">
            {order.payments.map((payment) => (
              <li key={payment.id} className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-fg">{formatMoney(payment.amount)}</p>
                  <p className="text-xs text-fg-muted">
                    {methodLabel(payment.method)} · {formatDate(payment.paidAt)}
                    {payment.note ? ` · ${payment.note}` : ""}
                  </p>
                </div>
                <form action={removeArtPayment} className="shrink-0">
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
          <ArtPaymentForm
            orderId={order.id}
            suggested={owed}
            defaultPaidAt={toDateInputValue(new Date())}
          />
        )}
      </section>

      <section className="card border-danger-line p-4">
        <form
          action={deleteArtOrder}
          className="flex flex-wrap items-center justify-between gap-3"
        >
          <input type="hidden" name="id" value={order.id} />
          <div>
            <p className="font-semibold text-fg">Delete this commission</p>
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
