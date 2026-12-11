import Link from "next/link";
import { getDb } from "@/lib/scope";
import { EmptyState, SectionHeading } from "@/components/ui";
import { formatDate, toDateInputValue } from "@/lib/money";
import { formatRate, formatTtd, formatUsd, landedCost } from "@/lib/trackers";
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
      include: { tracker: { select: { name: true } }, items: { select: { quantity: true } } },
      take: 50,
    }),
  ]);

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
          <span aria-hidden="true">📥</span> Record a purchase
        </h1>
        <p className="mt-1 text-sm text-fg-muted">
          What you paid the supplier, what it cost to ship, what customs took, and the rate you
          got. The app works out what one unit really costs and what to sell it for.
        </p>
      </div>

      <BuyForm
        trackers={trackers}
        defaultRate={lastRate}
        defaultBoughtOn={toDateInputValue(new Date())}
      />

      <section>
        <SectionHeading title="Bought so far" subtitle="Newest first" />
        {buys.length === 0 ? (
          <EmptyState>Nothing recorded yet.</EmptyState>
        ) : (
          <div className="card divide-y divide-line">
            {buys.map((buy) => {
              const landed = landedCost(buy);
              const sold = buy.items.reduce((sum, i) => sum + i.quantity, 0);
              const left = buy.quantity - sold;

              return (
                <div key={buy.id} className="flex flex-wrap items-start justify-between gap-3 p-4">
                  <div className="min-w-0">
                    <p className="font-semibold text-fg">
                      {buy.quantity} × {buy.tracker.name}
                    </p>
                    <p className="mt-0.5 text-sm text-fg-muted">
                      {formatDate(buy.boughtOn)} · {formatUsd(buy.unitCostUsd)} each
                      {buy.shippingUsd > 0 ? ` + ${formatUsd(buy.shippingUsd)} shipping` : ""}
                      {buy.dutyTtd > 0 ? ` + ${formatTtd(buy.dutyTtd)} duty` : ""} · at{" "}
                      {formatRate(buy.rate)}
                    </p>
                    <p className="mt-0.5 text-sm font-medium text-fg">
                      {formatTtd(landed.unitTtd)} a unit landed
                      <span className="font-normal text-fg-muted">
                        {" · "}
                        {left > 0 ? `${left} of ${buy.quantity} left` : "all sold"}
                      </span>
                    </p>
                    {buy.reference || buy.notes ? (
                      <p className="mt-0.5 truncate text-xs text-fg-subtle">
                        {[buy.reference, buy.notes].filter(Boolean).join(" · ")}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex shrink-0 items-start gap-3">
                    <p className="text-right font-bold tabular-nums text-fg">
                      {formatTtd(landed.totalTtd)}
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
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
