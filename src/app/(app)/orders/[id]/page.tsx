import Link from "next/link";
import { notFound } from "next/navigation";
import { getOrder } from "@/lib/queries";
import { BUCKET_CLASS, BUCKET_LABEL, bucketOf, orderMath } from "@/lib/ledger";
import { formatDate, formatMoney, toDateInputValue } from "@/lib/money";
import { deleteOrder, deletePayment, markPaidInFull, setOrderStatus, updateOrder } from "@/actions/orders";
import { PaymentForm } from "./payment-form";
import { methodLabel } from "@/lib/payment-methods";
import { readinessOf } from "@/lib/readiness";
import { getDb } from "@/lib/scope";
import { ItemBatchPicker, OrderBatchPicker } from "./item-batch";
import { EditItems, EditPayment } from "./corrections";
import { EmailOrder } from "@/components/email-order";
import { buildOrderEmail } from "@/lib/order-email";
import { readSetting, ORDER_EMAIL_TO } from "@/lib/settings";
import { headers } from "next/headers";

export const dynamic = "force-dynamic";

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const db = await getDb();
  const { id } = await params;
  const [order, batches, products, varieties, emailTo, head] = await Promise.all([
    getOrder(id),
    db.batch.findMany({
      orderBy: [{ madeOn: "desc" }],
      select: { id: true, code: true, label: true },
    }),
    db.product.findMany({
      where: { active: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true, unitLabel: true, unitPrice: true },
    }),
    db.variety.findMany({ select: { id: true, name: true } }),
    readSetting(ORDER_EMAIL_TO),
    headers(),
  ]);
  if (!order) notFound();

  const varietyNames = Object.fromEntries(varieties.map((v) => [v.id, v.name]));
  // The address the app is being read on, so the email can link back to the
  // order. Behind a proxy the forwarded header is the real one.
  const host = head.get("x-forwarded-host") ?? head.get("host");
  const origin = host ? `${head.get("x-forwarded-proto") ?? "https"}://${host}` : undefined;
  const email = buildOrderEmail(order, varietyNames, origin);

  const math = orderMath(order);
  const bucket = bucketOf(order, math);
  const readiness = readinessOf(order);

  return (
    <div className="space-y-6">
      <div>
        <Link href="/orders" className="text-sm font-medium text-fg-muted hover:text-fg">
          ← Orders
        </Link>
        <div className="mt-1 flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold tracking-tight text-fg">{order.customer.name}</h1>
          <span className={`pill ${BUCKET_CLASS[bucket]}`}>{BUCKET_LABEL[bucket]}</span>
          {readiness.ready ? (
            <span className="pill bg-success-soft text-success-fg ring-success-line">
              {readiness.label}
            </span>
          ) : null}
        </div>
        <p className="mt-1 text-sm text-fg-muted">
          Ordered {formatDate(order.orderedAt)}
          {order.deliveredAt ? ` · delivered ${formatDate(order.deliveredAt)}` : ""}
          {order.dueAt && !order.deliveredAt ? ` · due ${formatDate(order.dueAt)}` : ""}
        </p>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div className="card p-4">
          <p className="text-xs font-semibold text-fg-muted uppercase">Total</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-fg">{formatMoney(math.total)}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs font-semibold text-fg-muted uppercase">Paid</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-success">{formatMoney(math.paid)}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs font-semibold text-fg-muted uppercase">
            {math.balance < 0 ? "Credit" : "Balance"}
          </p>
          <p
            className={`mt-1 text-xl font-bold tabular-nums ${
              math.balance > 0 ? "text-danger" : math.balance < 0 ? "text-info" : "text-success"
            }`}
          >
            {formatMoney(Math.abs(math.balance))}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {order.status !== "DELIVERED" ? (
          <form action={setOrderStatus}>
            <input type="hidden" name="id" value={order.id} />
            <input type="hidden" name="status" value="DELIVERED" />
            <button className="btn-primary" type="submit">
              Mark delivered
            </button>
          </form>
        ) : (
          <form action={setOrderStatus}>
            <input type="hidden" name="id" value={order.id} />
            <input type="hidden" name="status" value="PENDING" />
            <button className="btn-secondary" type="submit">
              Undo delivery
            </button>
          </form>
        )}

        {math.balance > 0 ? (
          <form action={markPaidInFull}>
            <input type="hidden" name="id" value={order.id} />
            <button className="btn-secondary" type="submit">
              Paid in full ({formatMoney(math.balance)})
            </button>
          </form>
        ) : null}

        {order.status !== "CANCELLED" ? (
          <form action={setOrderStatus}>
            <input type="hidden" name="id" value={order.id} />
            <input type="hidden" name="status" value="CANCELLED" />
            <button className="btn-ghost" type="submit">
              Cancel order
            </button>
          </form>
        ) : (
          <form action={setOrderStatus}>
            <input type="hidden" name="id" value={order.id} />
            <input type="hidden" name="status" value="PENDING" />
            <button className="btn-secondary" type="submit">
              Reopen order
            </button>
          </form>
        )}
      </div>

      <section className="card p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-bold text-fg">Items</h2>
          <OrderBatchPicker
            orderId={order.id}
            currentBatchId={
              order.items.every((i) => i.batchId && i.batchId === order.items[0].batchId)
                ? order.items[0].batchId
                : null
            }
            batches={batches}
          />
        </div>
        <ul className="divide-y divide-line">
          {order.items.map((item) => (
            <li key={item.id} className="flex items-start justify-between gap-3 py-2.5">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-fg">{item.name}</p>
                <p className="text-xs text-fg-muted">
                  {item.quantity} × {formatMoney(item.unitPrice)}
                </p>
                <ItemBatchPicker itemId={item.id} batchId={item.batchId} batches={batches} />
              </div>
              <p className="shrink-0 font-semibold tabular-nums text-fg">
                {formatMoney(item.quantity * item.unitPrice)}
              </p>
            </li>
          ))}
        </ul>

        <div className="mt-3 border-t border-line pt-3">
          <EditItems orderId={order.id} items={order.items} products={products} />
        </div>
      </section>

      <EmailOrder email={email} defaultTo={emailTo} />

      <section className="card p-4">
        <h2 className="mb-3 font-bold text-fg">Payments</h2>

        {order.payments.length === 0 ? (
          <p className="mb-4 text-sm text-fg-muted">Nothing received yet.</p>
        ) : (
          <ul className="mb-4 divide-y divide-line">
            {order.payments.map((payment) => (
              <li key={payment.id} className="flex flex-wrap items-center justify-between gap-x-3 py-2.5">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-fg">
                    {formatMoney(payment.amount)}{" "}
                    <span className="font-normal text-fg-muted">
                      · {methodLabel(payment.method)}
                    </span>
                  </p>
                  <p className="text-xs text-fg-muted">
                    {formatDate(payment.paidAt)}
                    {payment.note ? ` · ${payment.note}` : ""}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <EditPayment payment={payment} />
                  <form action={deletePayment}>
                    <input type="hidden" name="paymentId" value={payment.id} />
                    <button
                      type="submit"
                      className="rounded-lg px-2 py-1 text-xs font-semibold text-fg-subtle hover:bg-danger-soft hover:text-danger"
                    >
                      Remove
                    </button>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        )}

        <PaymentForm orderId={order.id} suggested={Math.max(math.balance, 0)} />
      </section>

      <section className="card p-4">
        <h2 className="mb-3 font-bold text-fg">Details</h2>
        <form action={updateOrder} className="space-y-3">
          <input type="hidden" name="id" value={order.id} />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="orderedAt">
                Order date
              </label>
              <input
                id="orderedAt"
                name="orderedAt"
                type="date"
                className="field"
                defaultValue={toDateInputValue(order.orderedAt)}
              />
            </div>
            <div>
              <label className="label" htmlFor="dueAt">
                Deliver by
              </label>
              <input
                id="dueAt"
                name="dueAt"
                type="date"
                className="field"
                defaultValue={toDateInputValue(order.dueAt)}
              />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="notes">
              Notes
            </label>
            <textarea id="notes" name="notes" rows={2} className="field" defaultValue={order.notes ?? ""} />
          </div>
          <button type="submit" className="btn-secondary">
            Save details
          </button>
        </form>
      </section>

      <form action={deleteOrder}>
        <input type="hidden" name="id" value={order.id} />
        <button
          type="submit"
          className="text-sm font-semibold text-fg-subtle hover:text-danger"
        >
          Delete this order permanently
        </button>
      </form>
    </div>
  );
}
