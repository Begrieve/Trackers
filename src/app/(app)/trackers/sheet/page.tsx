import Link from "next/link";
import { getDb } from "@/lib/scope";
import { EmptyState } from "@/components/ui";
import { formatTtd } from "@/lib/trackers";
import { bulletsOf, compare, parseSpecs, sizedImage } from "@/lib/specs";
import { trackerRows } from "@/lib/tracker-queries";
import { PriceCards } from "./cards";

export const dynamic = "force-dynamic";

/**
 * The sheet you print and hand to someone.
 *
 * Everything in it is already in the ledger — what you stock, what it cost
 * you, what your mark-up makes it — so a price on this sheet is the same
 * price the order screen will charge. No second place to keep prices up to
 * date, which is how a printed price list goes stale.
 */
export default async function SheetPage({
  searchParams,
}: {
  searchParams: Promise<{ all?: string; layout?: string }>;
}) {
  const db = await getDb();
  const params = await searchParams;
  const showAll = params.all === "1";
  // Cards are the common errand — something to stand under the products on a
  // table — so they lead, and the full comparison is a click away.
  const asCards = params.layout !== "full";

  const [rows, trackers] = await Promise.all([
    trackerRows(),
    db.tracker.findMany({
      select: { id: true, imageUrl: true, specs: true, vendorUrl: true },
    }),
  ]);

  const extra = new Map(trackers.map((t) => [t.id, t]));

  // In stock by default: there is no sense advertising what you cannot hand
  // over. The link below shows the rest when you are taking orders ahead.
  const shown = rows
    .filter((r) => r.active)
    .filter((r) => showAll || r.inStock > 0)
    .map((r) => ({
      ...r,
      imageUrl: extra.get(r.id)?.imageUrl ?? null,
      specs: extra.get(r.id)?.specs ?? null,
      vendorUrl: extra.get(r.id)?.vendorUrl ?? null,
    }));

  const table = compare(shown.map((r) => ({ specs: parseSpecs(r.specs) })));

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/trackers" className="text-sm font-medium text-fg-muted hover:text-fg">
            ← Trackers
          </Link>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-fg">
            <span aria-hidden="true">🖨️</span>{" "}
            {asCards ? "Price cards" : "Comparison sheet"}
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-fg-muted">
            {asCards
              ? "One card a product, to cut out and stand under them on the table. "
              : "Everything side by side, for someone who has picked one up and is deciding. "}
            {showAll
              ? "Everything you offer, in stock or not."
              : "What you have on the shelf right now."}{" "}
            Print from your browser — the menus and buttons drop out.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href={`/trackers/sheet?${new URLSearchParams({
              ...(showAll ? { all: "1" } : {}),
              ...(asCards ? { layout: "full" } : {}),
            })}`}
            className="btn-secondary"
          >
            {asCards ? "Comparison sheet" : "Price cards"}
          </Link>
          <Link
            href={`/trackers/sheet?${new URLSearchParams({
              ...(showAll ? {} : { all: "1" }),
              ...(asCards ? {} : { layout: "full" }),
            })}`}
            className="btn-secondary"
          >
            {showAll ? "Only what's in stock" : "Include out of stock"}
          </Link>
        </div>
      </div>

      {shown.length === 0 ? (
        <EmptyState>
          {rows.length === 0 ? (
            <>
              Nothing to put on a sheet yet. Add devices on{" "}
              <Link href="/trackers" className="font-semibold text-danger underline">
                Trackers
              </Link>
              .
            </>
          ) : (
            <>
              Nothing in stock.{" "}
              <Link href="/trackers/sheet?all=1" className="font-semibold text-danger underline">
                Show everything you offer
              </Link>{" "}
              instead.
            </>
          )}
        </EmptyState>
      ) : asCards ? (
        <PriceCards products={shown} />
      ) : (
        <>
          <section className="print-block space-y-4">
            {shown.map((row) => {
              const specs = parseSpecs(row.specs);
              const bullets = bulletsOf(specs);
              return (
                <article
                  key={row.id}
                  className="card flex flex-col gap-4 p-4 sm:flex-row sm:items-start"
                >
                  {row.imageUrl ? (
                    // The vendor's own photograph, from their CDN.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={sizedImage(row.imageUrl, 420)!}
                      alt={row.name}
                      className="h-36 w-36 shrink-0 self-center rounded-xl bg-surface-2 object-contain p-2 sm:self-start"
                      loading="lazy"
                    />
                  ) : (
                    <div className="flex h-36 w-36 shrink-0 items-center justify-center self-center rounded-xl bg-surface-2 text-3xl sm:self-start">
                      <span aria-hidden="true">📡</span>
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                      <h2 className="text-lg font-bold text-fg">{row.name}</h2>
                      {row.suggestedPriceTtd === null ? null : (
                        <p className="text-xl font-bold tabular-nums text-success">
                          {formatTtd(row.suggestedPriceTtd)}
                        </p>
                      )}
                    </div>
                    {row.description ? (
                      <p className="mt-1 text-sm text-fg-muted">{row.description}</p>
                    ) : null}

                    {specs.filter((s) => s.label).length > 0 ? (
                      <dl className="mt-3 grid grid-cols-1 gap-x-6 gap-y-1 sm:grid-cols-2">
                        {specs
                          .filter((s) => s.label)
                          .map((spec) => (
                            <div key={spec.label} className="flex justify-between gap-3 text-sm">
                              <dt className="text-fg-muted">{spec.label}</dt>
                              <dd className="text-right font-medium text-fg">{spec.value}</dd>
                            </div>
                          ))}
                      </dl>
                    ) : null}

                    {bullets.length > 0 ? (
                      <ul className="mt-2 list-disc space-y-0.5 pl-5 text-sm text-fg">
                        {bullets.map((b, i) => (
                          <li key={i}>{b}</li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                </article>
              );
            })}
          </section>

          {table.length > 0 && shown.length > 1 ? (
            <section className="print-block">
              <h2 className="mb-3 text-lg font-bold text-fg">Side by side</h2>
              <div className="card overflow-x-auto">
                <table className="w-full min-w-[32rem] text-sm">
                  <thead>
                    <tr className="border-b border-line">
                      <th scope="col" className="p-3 text-left font-semibold text-fg-muted">
                        &nbsp;
                      </th>
                      {shown.map((row) => (
                        <th
                          key={row.id}
                          scope="col"
                          className="p-3 text-left font-bold text-fg"
                        >
                          {row.name}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-b border-line">
                      <th scope="row" className="p-3 text-left font-semibold text-fg-muted">
                        Price
                      </th>
                      {shown.map((row) => (
                        <td key={row.id} className="p-3 font-bold tabular-nums text-success">
                          {row.suggestedPriceTtd === null
                            ? "—"
                            : formatTtd(row.suggestedPriceTtd)}
                        </td>
                      ))}
                    </tr>
                    {table.map((line) => (
                      <tr key={line.label} className="border-b border-line last:border-0">
                        <th scope="row" className="p-3 text-left font-semibold text-fg-muted">
                          {line.label}
                        </th>
                        {line.cells.map((cell, i) => (
                          <td key={i} className="p-3 text-fg">
                            {/* An em dash, not a blank: this one does not say. */}
                            {cell ?? <span className="text-fg-subtle">—</span>}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ) : null}

          <p className="print-block text-xs text-fg-subtle">
            Prices in Trinidad and Tobago dollars. Specifications as published by the manufacturer.
          </p>
        </>
      )}
    </div>
  );
}
