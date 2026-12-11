"use client";

import { useActionState, useMemo, useState } from "react";
import { useFormStatus } from "react-dom";
import Link from "next/link";

import { recordBuy } from "@/actions/trackers";
import { formatTtd, formatUsd, landedCost, priceWithMarkup, RATE_SCALE } from "@/lib/trackers";
import type { ActionState } from "@/actions/customers";

export type BuyableTracker = { id: string; name: string; markupPct: number };

function Submit() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn-primary w-full sm:w-auto" disabled={pending}>
      {pending ? "Saving…" : "Record this purchase"}
    </button>
  );
}

/** Reads a money box the way the server will, so the sums shown match. */
function cents(value: string) {
  const n = Number(value.replace(/[$,\s]/g, ""));
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : 0;
}

function rateOf(value: string) {
  const n = Number(value.replace(/,/g, "").trim());
  return Number.isFinite(n) && n > 0 ? Math.round(n * RATE_SCALE) : 0;
}

/**
 * Recording a purchase, with the arithmetic shown as it is typed.
 *
 * The figure that matters is what one unit ends up costing once the freight
 * and the duty are in it — that is what the price is set from, and it is not
 * something anyone should have to work out on paper.
 */
export function BuyForm({
  trackers,
  defaultRate,
  defaultBoughtOn,
}: {
  trackers: BuyableTracker[];
  /** The rate used last time, already formatted. One less thing to look up. */
  defaultRate: string;
  defaultBoughtOn: string;
}) {
  const [state, formAction] = useActionState<ActionState, FormData>(recordBuy, {});

  const [trackerId, setTrackerId] = useState(trackers[0]?.id ?? "");
  const [quantity, setQuantity] = useState("1");
  const [unitCost, setUnitCost] = useState("");
  const [shipping, setShipping] = useState("");
  const [duty, setDuty] = useState("");
  const [rate, setRate] = useState(defaultRate);

  const tracker = trackers.find((t) => t.id === trackerId) ?? trackers[0];

  const sums = useMemo(() => {
    const qty = Math.max(Math.trunc(Number(quantity) || 0), 0);
    const parsedRate = rateOf(rate);
    if (qty === 0 || parsedRate === 0) return null;

    const landed = landedCost({
      quantity: qty,
      unitCostUsd: cents(unitCost),
      shippingUsd: cents(shipping),
      dutyTtd: cents(duty),
      rate: parsedRate,
    });
    return {
      ...landed,
      quantity: qty,
      price: priceWithMarkup(landed.unitTtd, tracker?.markupPct ?? 30),
    };
  }, [quantity, unitCost, shipping, duty, rate, tracker?.markupPct]);

  if (trackers.length === 0) {
    return (
      <div className="card p-4">
        <p className="text-sm text-fg-muted">
          Add a tracker first on{" "}
          <Link href="/trackers" className="font-semibold text-danger underline">
            Trackers
          </Link>
          , then come back and record what you paid for it.
        </p>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-4">
      <section className="card space-y-3 p-4">
        <h2 className="font-bold text-fg">What you bought</h2>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block min-w-0">
            <span className="label">Which tracker</span>
            <select
              name="trackerId"
              className="field"
              value={trackerId}
              onChange={(e) => setTrackerId(e.target.value)}
            >
              {trackers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block min-w-0">
            <span className="label">How many</span>
            <input
              name="quantity"
              type="number"
              min={1}
              required
              className="field"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
            />
          </label>
          <label className="block min-w-0">
            <span className="label">Bought on</span>
            <input name="boughtOn" type="date" className="field" defaultValue={defaultBoughtOn} />
          </label>
          <label className="block min-w-0">
            <span className="label">Invoice or supplier (optional)</span>
            <input name="reference" className="field" placeholder="INV-4417" />
          </label>
        </div>
      </section>

      <section className="card space-y-3 p-4">
        <div>
          <h2 className="font-bold text-fg">What it cost to get here</h2>
          <p className="mt-0.5 text-sm text-fg-muted">
            Freight and duty belong to the whole purchase, not to one unit — the app spreads them
            across the lot.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block min-w-0">
            <span className="label">Each one, in US dollars</span>
            <div className="relative min-w-0">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-fg-subtle"
              >
                US$
              </span>
              <input
                name="unitCostUsd"
                inputMode="decimal"
                required
                className="field pl-11"
                placeholder="25.00"
                value={unitCost}
                onChange={(e) => setUnitCost(e.target.value)}
              />
            </div>
          </label>

          <label className="block min-w-0">
            <span className="label">Shipping for the lot, in US dollars</span>
            <div className="relative min-w-0">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-fg-subtle"
              >
                US$
              </span>
              <input
                name="shippingUsd"
                inputMode="decimal"
                className="field pl-11"
                placeholder="40.00"
                value={shipping}
                onChange={(e) => setShipping(e.target.value)}
              />
            </div>
          </label>

          <label className="block min-w-0">
            <span className="label">Duty and clearance, in TT dollars</span>
            <div className="relative min-w-0">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-fg-subtle"
              >
                TT$
              </span>
              <input
                name="dutyTtd"
                inputMode="decimal"
                className="field pl-11"
                placeholder="150.00"
                value={duty}
                onChange={(e) => setDuty(e.target.value)}
              />
            </div>
          </label>

          <label className="block min-w-0">
            <span className="label">Rate you got</span>
            <div className="relative min-w-0">
              <input
                name="rate"
                inputMode="decimal"
                required
                className="field pr-24"
                placeholder="6.80"
                value={rate}
                onChange={(e) => setRate(e.target.value)}
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-fg-subtle"
              >
                TT$ per US$1
              </span>
            </div>
          </label>
        </div>
      </section>

      {sums ? (
        <section className="card space-y-2 p-4">
          <h2 className="font-bold text-fg">So it works out at</h2>
          <dl className="space-y-1.5 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-fg-muted">
                Goods — {sums.quantity} × {formatUsd(cents(unitCost))}
              </dt>
              <dd className="tabular-nums text-fg">{formatUsd(sums.goodsUsd)}</dd>
            </div>
            {cents(shipping) > 0 ? (
              <div className="flex justify-between gap-3">
                <dt className="text-fg-muted">Shipping</dt>
                <dd className="tabular-nums text-fg">{formatUsd(cents(shipping))}</dd>
              </div>
            ) : null}
            <div className="flex justify-between gap-3 border-t border-line pt-1.5">
              <dt className="text-fg-muted">Paid in US dollars</dt>
              <dd className="font-semibold tabular-nums text-fg">{formatUsd(sums.paidUsd)}</dd>
            </div>
            {cents(duty) > 0 ? (
              <div className="flex justify-between gap-3">
                <dt className="text-fg-muted">Duty and clearance</dt>
                <dd className="tabular-nums text-fg">{formatTtd(cents(duty))}</dd>
              </div>
            ) : null}
            <div className="flex justify-between gap-3 border-t border-line pt-1.5">
              <dt className="font-semibold text-fg">Landed, all in</dt>
              <dd className="font-bold tabular-nums text-fg">{formatTtd(sums.totalTtd)}</dd>
            </div>
          </dl>

          <div className="mt-2 grid grid-cols-2 gap-3 border-t border-line pt-3">
            <div>
              <p className="label">Each one costs</p>
              <p className="text-xl font-bold tabular-nums text-fg">{formatTtd(sums.unitTtd)}</p>
            </div>
            <div>
              <p className="label">Sell at ({tracker?.markupPct ?? 30}%)</p>
              <p className="text-xl font-bold tabular-nums text-success">{formatTtd(sums.price)}</p>
            </div>
          </div>
        </section>
      ) : null}

      <label className="block">
        <span className="label">Notes (optional)</span>
        <input name="notes" className="field" placeholder="Held at customs a week" />
      </label>

      {state.error ? (
        <p role="alert" className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">
          {state.error}
        </p>
      ) : null}
      {state.ok && state.message ? (
        <p className="text-sm font-medium text-success">Saved · {state.message}</p>
      ) : null}

      <Submit />
    </form>
  );
}
