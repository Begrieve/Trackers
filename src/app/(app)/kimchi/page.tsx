import Link from "next/link";
import { getDb } from "@/lib/scope";
import { getOrders } from "@/lib/queries";
import { bucketOf, orderMath, rollUp } from "@/lib/ledger";
import { stockByVariety } from "@/lib/stock";
import { formatDate, formatMoney } from "@/lib/money";
import { formatAge } from "@/lib/age";
import { formatWeight, jarsFrom } from "@/lib/weight";
import { shelfByVariety } from "@/lib/shelf";
import { ALLOCATION_KINDS, ALLOCATION_LABEL, type AllocationKindValue } from "@/lib/allocations";
import { OrderCard } from "@/components/order-card";
import { EmptyState, SectionHeading, StatCard } from "@/components/ui";
import { readyCount } from "@/lib/readiness";
import { SetAsideJars } from "@/components/set-aside-jars";

export const dynamic = "force-dynamic";

export default async function KimchiPage() {
  const db = await getDb();
  const [orders, batches, allocations, products, people] = await Promise.all([
    getOrders(),
    db.batch.findMany({
      include: {
        yields: true,
        allocations: true,
        orderItems: { select: { varietyId: true, quantity: true, jarWeightOz: true } },
      },
      orderBy: [{ madeOn: "desc" }, { createdAt: "desc" }],
    }),
    db.batchAllocation.findMany({
      select: {
        varietyId: true,
        name: true,
        quantity: true,
        jarWeightOz: true,
        kind: true,
        wentOutOn: true,
      },
    }),
    db.product.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
    db.customer.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);

  const totals = rollUp(orders);
  const ready = readyCount(orders);

  const stock = stockByVariety(
    batches.flatMap((b) => b.yields),
    orders.flatMap((order) =>
      order.items
        .filter((i) => i.varietyId)
        .map((i) => ({
          varietyId: i.varietyId!,
          name: i.name,
          quantity: i.quantity,
          jarWeightOz: i.jarWeightOz ?? 16,
          batchId: i.batchId,
          status: order.status,
        })),
    ),
    allocations
      .filter((a) => a.varietyId)
      .map((a) => ({
        varietyId: a.varietyId!,
        name: a.name,
        quantity: a.quantity,
        jarWeightOz: a.jarWeightOz,
      })),
  );

  const jars = {
    onHand: stock.reduce((sum, r) => sum + r.onHand, 0),
    spare: stock.reduce((sum, r) => sum + r.spare, 0),
    promised: stock.reduce((sum, r) => sum + r.committed, 0),
    short: stock.reduce((sum, r) => sum + r.short, 0),
  };

  // Only the products actually worth acting on: something to cook, or jars free
  // to sell.
  const needsAttention = stock.filter((row) => row.short > 0 || row.spare > 0).slice(0, 5);
  const awaitingYield = batches.filter((b) => b.yields.length === 0);
  const latest = batches[0];

  const shelf = new Map(shelfByVariety(batches).map((row) => [row.varietyId, row]));

  // Jars that left without money, grouped by where they went. Ones still
  // waiting to be handed over are counted apart: they have not left yet, and
  // the delivery run is where they belong.
  const gone = allocations.filter((a) => a.wentOutOn !== null);
  const givenByKind = ALLOCATION_KINDS.map((kind) => ({
    ...kind,
    jars: gone
      .filter((a) => a.kind === (kind.value as AllocationKindValue))
      .reduce((sum, a) => sum + a.quantity, 0),
  })).filter((row) => row.jars > 0);

  const givenTotal = givenByKind.reduce((sum, r) => sum + r.jars, 0);
  const toHandOver = allocations
    .filter((a) => a.wentOutOn === null)
    .reduce((sum, a) => sum + a.quantity, 0);

  const withMath = orders.map((order) => ({ order, math: orderMath(order) }));
  const owesMoney = withMath.filter(({ order, math }) => bucketOf(order, math) === "UNPAID_RECEIVABLE");
  const owePr = withMath.filter(({ order, math }) => bucketOf(order, math) === "PREPAID_OWE_PRODUCT");
  const awaiting = withMath.filter(({ order, math }) => bucketOf(order, math) === "AWAITING_DELIVERY");

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/" className="text-sm font-medium text-fg-muted hover:text-fg">
            ← Dashboard
          </Link>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-fg">
            <span aria-hidden="true">🥬</span> Kimchi
          </h1>
          <p className="text-sm text-fg-muted">Where every jar and every dollar stands right now.</p>
        </div>
        <Link href="/orders/new" className="btn-primary">
          + New order
        </Link>
      </div>

      {/* These used to be tabs of their own. With three areas of the business
          the tab bar could not hold them all, so they live here, where the
          kimchi is. */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { href: "/orders", icon: "🧾", label: "Orders", hint: "Who ordered what" },
          { href: "/deliveries", icon: "🛵", label: "Delivery run", hint: "What goes out now" },
          { href: "/batches", icon: "🫙", label: "Batches", hint: "What you cooked" },
          { href: "/products", icon: "🥬", label: "Jars", hint: "Sizes and prices" },
        ].map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="card p-3 transition hover:bg-surface-2"
          >
            <p className="font-bold text-fg">
              <span aria-hidden="true">{item.icon}</span> {item.label}
            </p>
            <p className="mt-0.5 text-xs text-fg-muted">{item.hint}</p>
          </Link>
        ))}
      </section>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Cash to collect"
          value={formatMoney(totals.outstanding)}
          hint="Everything still owed to you"
          tone="rose"
          href="/orders?filter=owed"
        />
        <StatCard
          label="Owed on delivery"
          value={formatMoney(totals.collectOnDelivery)}
          hint="Undelivered orders, unpaid"
          tone="amber"
          href="/orders?filter=pending"
        />
        <StatCard
          label="Delivered, unpaid"
          value={formatMoney(totals.receivable)}
          hint="Receivables to chase"
          tone="rose"
          href="/orders?filter=receivable"
        />
        <StatCard
          label="Prepaid — you owe kimchi"
          value={formatMoney(totals.prepaid)}
          hint={`${totals.jarsOwed} ${totals.jarsOwed === 1 ? "jar" : "jars"} still to deliver`}
          tone="violet"
          href="/orders?filter=prepaid"
        />
      </section>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Collected" value={formatMoney(totals.collected)} tone="emerald" hint="All payments received" />
        <StatCard label="Total ordered" value={formatMoney(totals.orderedValue)} hint="Lifetime order value" />
        <StatCard label="Open orders" value={String(totals.ordersOpen)} hint="Not yet delivered" />
        <StatCard
          label="Ready to hand over"
          value={String(ready)}
          hint={ready > 0 ? "Jars made and set aside" : "Nothing set aside yet"}
          tone={ready > 0 ? "emerald" : "neutral"}
          href="/orders?filter=ready"
        />
        <StatCard label="Customer credit" value={formatMoney(totals.credit)} hint="Overpayments on file" />
      </section>

      <section>
        <SectionHeading
          title="Jars and batches"
          subtitle={
            latest
              ? `Last cook ${latest.code} · ${formatDate(latest.madeOn)}`
              : "No batches recorded yet"
          }
          action={
            <Link href="/batches" className="text-sm font-semibold text-brand hover:underline">
              All batches →
            </Link>
          }
        />

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard
            label="On hand"
            value={formatWeight(jars.onHand)}
            hint="Made and still held"
            href="/batches"
          />
          <StatCard
            label="Spare"
            value={formatWeight(jars.spare)}
            hint="Free to sell"
            tone={jars.spare > 0 ? "emerald" : "neutral"}
            href="/batches"
          />
          <StatCard
            label="Promised"
            value={formatWeight(jars.promised)}
            hint="Claimed by open orders"
            tone="violet"
            href="/orders?filter=pending"
          />
          <StatCard
            label="Short"
            value={formatWeight(jars.short)}
            hint={jars.short > 0 ? "Still to cook" : "Every order covered"}
            tone={jars.short > 0 ? "rose" : "neutral"}
            href="/deliveries"
          />
        </div>

        {awaitingYield.length > 0 ? (
          <p className="card mt-3 border-warn-line bg-warn-soft/50 p-4 text-sm text-warn-fg">
            {awaitingYield.length} {awaitingYield.length === 1 ? "batch is" : "batches are"} waiting
            on a jar count, so {awaitingYield.length === 1 ? "it doesn't" : "they don't"} count as
            stock yet.{" "}
            {awaitingYield.map((b, i) => (
              <span key={b.id}>
                {i > 0 ? ", " : ""}
                <Link href={`/batches/${b.id}/edit`} className="font-semibold underline">
                  {b.code}
                </Link>
              </span>
            ))}
          </p>
        ) : null}

        <SetAsideJars
          people={people}
          rows={products
            .filter((p) => p.varietyId)
            .map((p) => ({
              productId: p.id,
              name: p.name,
              spare: jarsFrom(
                stock.find((s) => s.varietyId === p.varietyId)?.spare ?? 0,
                p.jarWeightOz,
              ),
            }))}
        />

        {needsAttention.length > 0 ? (
          <div className="card mt-3 divide-y divide-line">
            {needsAttention.map((row) => (
              <div key={row.varietyId} className="flex items-center justify-between gap-3 p-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-fg">{row.name}</p>
                  {shelf.get(row.varietyId)?.oldest ? (
                    <p className="truncate text-xs text-fg-muted">
                      oldest {formatAge(shelf.get(row.varietyId)!.oldest!.madeOn)}
                    </p>
                  ) : null}
                </div>
                <p className="shrink-0 text-sm font-bold tabular-nums">
                  {row.short > 0 ? (
                    <span className="text-danger">{formatWeight(row.short)} short</span>
                  ) : (
                    <span className="text-success">{formatWeight(row.spare)} spare</span>
                  )}
                </p>
              </div>
            ))}
          </div>
        ) : null}
      </section>

      {givenTotal > 0 || toHandOver > 0 ? (
        <section>
          <SectionHeading
            title="Out without money"
            subtitle={
              toHandOver > 0
                ? `${givenTotal} gone · ${toHandOver} still to hand over`
                : `${givenTotal} ${givenTotal === 1 ? "jar" : "jars"} that never became revenue`
            }
            action={
              <Link href="/set-aside" className="text-sm font-semibold text-brand hover:underline">
                See and edit →
              </Link>
            }
          />
          <Link href="/set-aside" className="card block divide-y divide-line transition hover:bg-surface-2">
            {toHandOver > 0 ? (
              <div className="flex items-center justify-between gap-3 bg-warn-soft/40 p-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-warn-fg">Still to hand over</p>
                  <p className="truncate text-xs text-fg-muted">On the delivery run</p>
                </div>
                <p className="shrink-0 text-lg font-bold tabular-nums text-warn-fg">{toHandOver}</p>
              </div>
            ) : null}
            {givenByKind.map((row) => (
              <div key={row.value} className="flex items-center justify-between gap-3 p-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-fg">{ALLOCATION_LABEL[row.value]}</p>
                  <p className="truncate text-xs text-fg-muted">{row.hint}</p>
                </div>
                <p className="shrink-0 text-lg font-bold tabular-nums text-fg">{row.jars}</p>
              </div>
            ))}
          </Link>
        </section>
      ) : null}

      <section>
        <SectionHeading
          title="They owe you money"
          subtitle="Delivered, not paid in full"
          action={
            owesMoney.length > 0 ? (
              <span className="text-sm font-semibold tabular-nums text-danger">
                {formatMoney(totals.receivable)}
              </span>
            ) : null
          }
        />
        {owesMoney.length === 0 ? (
          <EmptyState>Nothing outstanding on delivered orders. Nice.</EmptyState>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {owesMoney.map(({ order }) => (
              <OrderCard key={order.id} order={order} />
            ))}
          </div>
        )}
      </section>

      <section>
        <SectionHeading
          title="You owe them kimchi"
          subtitle="Paid up front, not delivered yet"
          action={
            owePr.length > 0 ? (
              <span className="text-sm font-semibold tabular-nums text-info">
                {formatMoney(totals.prepaid)}
              </span>
            ) : null
          }
        />
        {owePr.length === 0 ? (
          <EmptyState>No prepaid orders waiting on delivery.</EmptyState>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {owePr.map(({ order }) => (
              <OrderCard key={order.id} order={order} />
            ))}
          </div>
        )}
      </section>

      <section>
        <SectionHeading
          title="Ordered — collect on delivery"
          subtitle="No money taken yet"
          action={
            awaiting.length > 0 ? (
              <span className="text-sm font-semibold tabular-nums text-warn">
                {formatMoney(awaiting.reduce((sum, { math }) => sum + math.collectOnDelivery, 0))}
              </span>
            ) : null
          }
        />
        {awaiting.length === 0 ? (
          <EmptyState>
            No open orders.{" "}
            <Link href="/orders/new" className="font-semibold text-danger underline">
              Add one
            </Link>
            .
          </EmptyState>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {awaiting.map(({ order }) => (
              <OrderCard key={order.id} order={order} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
