import Link from "next/link";
import { EmptyState, SectionHeading, StatCard } from "@/components/ui";
import { getDb } from "@/lib/scope";
import { formatTtd } from "@/lib/trackers";
import { rollUpTrackers, trackerOrdersWithTotals, trackerRows } from "@/lib/tracker-queries";
import { AddTracker, EditTracker } from "./tracker-forms";
import { Catalogue } from "./catalogue";

export const dynamic = "force-dynamic";

export default async function TrackersPage() {
  const db = await getDb();
  const [rows, orders, saved] = await Promise.all([
    trackerRows(),
    trackerOrdersWithTotals(),
    db.tracker.findMany({
      select: { id: true, imageUrl: true, specs: true, vendorUrl: true, catalogueId: true },
    }),
  ]);
  const extra = new Map(saved.map((t) => [t.id, t]));
  const totals = rollUpTrackers(orders, rows);

  const open = orders.filter((o) => o.status === "PENDING").length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-fg">
            <span aria-hidden="true">📡</span> Trackers
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-fg-muted">
            Bought in US dollars, sold in TT dollars. What you pay the supplier, the freight and
            the duty all go into the cost of a unit, and the mark-up goes on top of that — so the
            profit is what you actually kept, not what the shipping bill handed back.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Catalogue
            alreadyHave={saved.map((t) => t.catalogueId).filter((h): h is string => Boolean(h))}
          />
          <AddTracker />
        </div>
      </div>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Profit earned"
          value={formatTtd(totals.earned)}
          hint="Delivered and paid for"
          tone={totals.earned >= 0 ? "emerald" : "rose"}
        />
        <StatCard
          label="Profit pending"
          value={formatTtd(totals.pending)}
          hint="Not delivered, or not paid"
          tone="violet"
        />
        <StatCard
          label="Owed to you"
          value={formatTtd(totals.owed)}
          hint="Delivered, not paid in full"
          tone={totals.owed > 0 ? "rose" : "neutral"}
        />
        <StatCard
          label="Stock on hand"
          value={String(totals.unitsInStock)}
          hint={`${formatTtd(totals.stockValue)} tied up`}
          tone="amber"
        />
      </section>

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Link href="/trackers/buys" className="card p-4 transition hover:bg-surface-2">
          <p className="font-bold text-fg">
            <span aria-hidden="true">📥</span> Record a purchase
          </p>
          <p className="mt-0.5 text-sm text-fg-muted">
            What you paid in US dollars, the freight, the duty and the rate you got.
          </p>
        </Link>
        <Link href="/trackers/sheet" className="card p-4 transition hover:bg-surface-2">
          <p className="font-bold text-fg">
            <span aria-hidden="true">🖨️</span> Print for the table
          </p>
          <p className="mt-0.5 text-sm text-fg-muted">
            Price cards to stand under the products, or the whole range side by side.
          </p>
        </Link>
        <Link href="/trackers/orders" className="card p-4 transition hover:bg-surface-2">
          <p className="font-bold text-fg">
            <span aria-hidden="true">🧾</span> Tracker orders
          </p>
          <p className="mt-0.5 text-sm text-fg-muted">
            {orders.length === 0
              ? "Nobody has ordered one yet."
              : `${orders.length} ${orders.length === 1 ? "order" : "orders"}${open > 0 ? `, ${open} still open` : ""}`}
          </p>
        </Link>
      </section>

      <section>
        <SectionHeading
          title="What you sell"
          subtitle="Cost is from the most recent purchase; the price is that plus the mark-up"
        />
        {rows.length === 0 ? (
          <EmptyState>
            No trackers yet. Add one above, then record what you paid for the first lot.
          </EmptyState>
        ) : (
          <div className="card divide-y divide-line">
            {rows.map((row) => (
              <div key={row.id} className={`p-4 ${row.active ? "" : "opacity-60"}`}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-fg">
                      {row.name}
                      {row.active ? null : (
                        <span className="ml-2 text-xs font-medium text-fg-subtle">
                          not offered
                        </span>
                      )}
                    </p>
                    <p className="mt-0.5 text-sm text-fg-muted">
                      {row.description ? `${row.description} · ` : ""}
                      {row.inStock} in stock ·{" "}
                      {row.priceTtd === null
                        ? `${row.markupPct}% mark-up`
                        : row.actualMarkupPct === null
                          ? "price set"
                          : `price set · ${row.actualMarkupPct}% on cost`}
                      {row.buyCount === 0 ? " · nothing bought yet" : ""}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-start gap-3">
                    <div className="text-right">
                      {row.suggestedPriceTtd === null ? (
                        <p className="text-sm text-fg-subtle">no cost yet</p>
                      ) : (
                        <>
                          <p className="font-bold tabular-nums text-fg">
                            {formatTtd(row.suggestedPriceTtd)}
                          </p>
                          <p className="text-xs text-fg-muted">
                            costs {formatTtd(row.lastUnitCostTtd ?? 0)}
                          </p>
                        </>
                      )}
                    </div>
                    <EditTracker
                      tracker={{
                        id: row.id,
                        name: row.name,
                        description: row.description,
                        active: row.active,
                        markupPct: row.markupPct,
                        priceTtd: row.priceTtd,
                        lastUnitCostTtd: row.lastUnitCostTtd,
                        imageUrl: extra.get(row.id)?.imageUrl ?? null,
                        specs: extra.get(row.id)?.specs ?? null,
                        vendorUrl: extra.get(row.id)?.vendorUrl ?? null,
                      }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
