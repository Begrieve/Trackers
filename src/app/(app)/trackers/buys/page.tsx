import Link from "next/link";
import { getDb } from "@/lib/scope";
import { EmptyState, SectionHeading } from "@/components/ui";
import { formatDate, toDateInputValue } from "@/lib/money";
import { formatRate, formatTtd, formatUsd } from "@/lib/trackers";
import { costedLines } from "@/lib/tracker-queries";
import { removeBuy } from "@/actions/trackers";
import { BuyForm } from "./buy-form";

export const dynamic = "force-dynamic";

export default async function TrackerBuysPage() {
  const db = await getDb();

  const [trackers, buys] = await Promise.all([
    db.tracker.findMany({
      where: { active: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true, markupPct: true },
    }),
    db.trackerBuy.findMany({
      orderBy: [{ boughtOn: "desc" }, { createdAt: "desc" }],
      include: {
        lines: {
          select: { id: true, trackerId: true, quantity: true, unitCostUsd: true },
          orderBy: { id: "asc" },
        },
        items: { select: { quantity: true } },
      },
      take: 50,
    }),
  ]);

  const nameOf = new Map(trackers.map((t) => [t.id, t.name]));
  // Names of devices no longer offered still have to print on an old order.
  const allNames = new Map(
    (await db.tracker.findMany({ select: { id: true, name: true } })).map((t) => [t.id, t.name]),
  );

  // The rate you used last time is almost always the one you want again, so
  // it is offered rather than looked up.
  const lastRate = buys[0] ? formatRate(buys[0].rate) : "";

  return (
    <div className="space-y-6">
      <div>
        <Link href="/trackers" className="text-sm font-medium text-fg-muted hover:text-fg">
          ← Trackers
        </Link>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-fg">
          <span aria-hidden="true">📥</span> Record a supplier order
        </h1>
        <p className="mt-1 text-sm text-fg-muted">
          Everything on the one order, then the shipping, the tax and the duty that came with it.
          The app shares those across the lines and works out what each device really cost.
        </p>
      </div>

      <BuyForm
        trackers={trackers}
        defaultRate={lastRate}
        defaultBoughtOn={toDateInputValue(new Date())}
      />

      <section>
        <SectionHeading title="Orders placed" subtitle="Newest first" />
        {buys.length === 0 ? (
          <EmptyState>Nothing recorded yet.</EmptyState>
        ) : (
          <div className="card divide-y divide-line">
            {buys.map((buy) => {
              const costs = costedLines(buy);
              const sold = buy.items.reduce((sum, i) => sum + i.quantity, 0);
              const left = costs.units - sold;

              return (
                <div key={buy.id} className="p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-fg">
                        {formatDate(buy.boughtOn)}
                        {buy.reference ? (
                          <span className="font-normal text-fg-muted"> · {buy.reference}</span>
                        ) : null}
                      </p>
                      <p className="mt-0.5 text-sm text-fg-muted">
                        {formatUsd(costs.goodsUsd)} of devices
                        {costs.shippingUsd > 0 ? ` + ${formatUsd(costs.shippingUsd)} shipping` : ""}
                        {costs.taxUsd > 0 ? ` + ${formatUsd(costs.taxUsd)} tax` : ""}
                        {costs.adjustmentUsd !== 0
                          ? ` ${costs.adjustmentUsd > 0 ? "+" : "−"} ${formatUsd(Math.abs(costs.adjustmentUsd))} adjusted`
                          : ""}
                        {costs.dutyTtd > 0 ? ` + ${formatTtd(costs.dutyTtd)} duty` : ""} · at{" "}
                        {formatRate(buy.rate)}
                      </p>
                      <p className="mt-0.5 text-sm text-fg-muted">
                        {left > 0 ? `${left} of ${costs.units} left` : "all sold"}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-start gap-3">
                      <p className="text-right font-bold tabular-nums text-fg">
                        {formatTtd(costs.totalTtd)}
                      </p>
                      <form action={removeBuy}>
                        <input type="hidden" name="id" value={buy.id} />
                        <button
                          type="submit"
                          className="rounded-lg px-2 py-1 text-xs font-semibold text-fg-subtle hover:bg-danger-soft hover:text-danger"
                        >
                          Delete
                        </button>
                      </form>
                    </div>
                  </div>

                  <ul className="mt-2 space-y-1 border-t border-line pt-2">
                    {costs.lines.map((line) => {
                      const source = buy.lines.find((l) => l.id === line.key);
                      const name = source
                        ? (nameOf.get(source.trackerId) ??
                          allNames.get(source.trackerId) ??
                          "a device")
                        : "a device";
                      return (
                        <li
                          key={line.key}
                          className="flex flex-wrap items-baseline justify-between gap-2 text-sm"
                        >
                          <span className="min-w-0 text-fg">
                            {line.quantity} × {name}
                            <span className="text-fg-muted">
                              {" "}
                              at {formatUsd(source?.unitCostUsd ?? 0)}
                            </span>
                          </span>
                          <span className="shrink-0 tabular-nums text-fg-muted">
                            <span className="font-semibold text-fg">{formatTtd(line.unitTtd)}</span>{" "}
                            each landed
                          </span>
                        </li>
                      );
                    })}
                  </ul>

                  {buy.notes ? (
                    <p className="mt-2 text-xs text-fg-subtle">{buy.notes}</p>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
