import Link from "next/link";
import { businessSummary } from "@/lib/business";
import { formatMoney } from "@/lib/money";
import { StatCard } from "@/components/ui";

export const dynamic = "force-dynamic";

/**
 * One business, three areas of income.
 *
 * The top of the page is the whole thing — what each area has earned and what
 * that comes to together. Underneath, one block an area with what it still
 * owes you and what is still to go out, and a way in.
 *
 * Each area keeps its own detail on its own page. A dashboard that tried to
 * show everything would end up showing the kimchi, because that is where most
 * of the rows are.
 */
export default async function DashboardPage() {
  const { areas, total } = await businessSummary();

  const earning = areas.filter((a) => a.totals.earned !== 0 || a.totals.pending !== 0);
  const share = (earned: number) =>
    total.earned > 0 ? Math.round((earned / total.earned) * 100) : null;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-fg">The business</h1>
        <p className="text-sm text-fg-muted">
          Three ways money comes in. Everything in TT dollars.
        </p>
      </div>

      <section>
        <div className="card overflow-hidden">
          <div className="border-b border-line bg-surface-2 p-5">
            <p className="label">Profit earned, all in</p>
            <p
              className={`mt-1 text-4xl font-bold tabular-nums ${
                total.earned >= 0 ? "text-success" : "text-danger"
              }`}
            >
              {formatMoney(total.earned)}
            </p>
            <p className="mt-1 text-sm text-fg-muted">
              Out of <span className="font-semibold text-fg">{formatMoney(total.collected)}</span>{" "}
              collected. A further{" "}
              <span className="font-semibold text-fg">{formatMoney(total.pending)}</span> of profit
              is promised but not yet both handed over and paid.
            </p>
          </div>

          <div className="grid grid-cols-1 divide-y divide-line sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            {areas.map((area) => {
              const pct = share(area.totals.earned);
              return (
                <Link
                  key={area.key}
                  href={area.href}
                  className="block p-4 transition hover:bg-surface-2"
                >
                  <p className="font-bold text-fg">
                    <span aria-hidden="true">{area.icon}</span> {area.label}
                  </p>
                  <p
                    className={`mt-1 text-2xl font-bold tabular-nums ${
                      area.totals.earned >= 0 ? "text-success" : "text-danger"
                    }`}
                  >
                    {formatMoney(area.totals.earned)}
                  </p>
                  <p className="mt-0.5 text-xs text-fg-muted">
                    kept out of {formatMoney(area.totals.collected)} collected
                    {pct === null ? "" : ` · ${pct}% of your profit`}
                  </p>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Collected"
          value={formatMoney(total.collected)}
          hint="Money in, across all three"
          tone="emerald"
        />
        <StatCard
          label="Owed to you"
          value={formatMoney(total.owed)}
          hint="Handed over, not paid in full"
          tone={total.owed > 0 ? "rose" : "neutral"}
        />
        <StatCard
          label="Paid up front"
          value={formatMoney(total.prepaid)}
          hint="Taken on things still to come"
          tone="violet"
        />
        <StatCard
          label="Still to go out"
          value={String(areas.reduce((sum, a) => sum + a.open, 0))}
          hint="Open orders across all three"
          tone="amber"
        />
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-bold text-fg">Each area</h2>
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
          {areas.map((area) => (
            <div key={area.key} className="card flex flex-col p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-bold text-fg">
                  <span aria-hidden="true">{area.icon}</span> {area.label}
                </h3>
                <Link href={area.href} className="text-sm font-semibold text-brand hover:underline">
                  Open →
                </Link>
              </div>

              <dl className="mt-3 flex-1 space-y-1.5 text-sm">
                <div className="flex justify-between gap-3">
                  <dt className="text-fg-muted">Collected</dt>
                  <dd className="font-semibold tabular-nums text-fg">
                    {formatMoney(area.totals.collected)}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-fg-muted">Earned</dt>
                  <dd
                    className={`font-semibold tabular-nums ${
                      area.totals.earned >= 0 ? "text-success" : "text-danger"
                    }`}
                  >
                    {formatMoney(area.totals.earned)}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-fg-muted">Pending</dt>
                  <dd className="tabular-nums text-fg">{formatMoney(area.totals.pending)}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-fg-muted">Owed to you</dt>
                  <dd
                    className={`tabular-nums ${
                      area.totals.owed > 0 ? "font-semibold text-danger" : "text-fg"
                    }`}
                  >
                    {formatMoney(area.totals.owed)}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-fg-muted">Still to go out</dt>
                  <dd className="tabular-nums text-fg">{area.open}</dd>
                </div>
              </dl>
            </div>
          ))}
        </div>
      </section>

      {earning.length === 0 ? (
        <p className="card p-4 text-sm text-fg-muted">
          Nothing recorded in any area yet. Start with an{" "}
          <Link href="/orders/new" className="font-semibold text-danger underline">
            order
          </Link>
          , or set up what you sell in each section above.
        </p>
      ) : null}

      <section className="space-y-3">
        <h2 className="text-lg font-bold text-fg">Start something</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {[
            { href: "/orders/new", icon: "🥬", label: "Kimchi order" },
            { href: "/trackers/orders/new", icon: "📡", label: "Tracker sale" },
            { href: "/art/orders/new", icon: "🎨", label: "Commission" },
          ].map((item) => (
            <Link key={item.href} href={item.href} className="card p-4 transition hover:bg-surface-2">
              <p className="font-bold text-fg">
                <span aria-hidden="true">{item.icon}</span> {item.label}
              </p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
