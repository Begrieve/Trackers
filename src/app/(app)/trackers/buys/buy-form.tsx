"use client";

import { useActionState, useMemo, useState } from "react";
import { useFormStatus } from "react-dom";
import Link from "next/link";

import { recordBuy } from "@/actions/trackers";
import {
  formatTtd,
  formatUsd,
  priceWithMarkup,
  purchaseCosts,
  RATE_SCALE,
} from "@/lib/trackers";
import type { ActionState } from "@/actions/customers";

export type BuyableTracker = { id: string; name: string; markupPct: number };

function Submit({ lines }: { lines: number }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn-primary w-full sm:w-auto" disabled={pending || lines === 0}>
      {pending ? "Saving…" : lines === 0 ? "Add a device" : "Record this order"}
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

function MoneyField({
  label,
  name,
  prefix,
  placeholder,
  value,
  onChange,
  hint,
  required,
}: {
  label: string;
  name: string;
  prefix: string;
  placeholder: string;
  value: string;
  onChange: (v: string) => void;
  hint?: string;
  required?: boolean;
}) {
  return (
    <label className="block min-w-0">
      <span className="label">{label}</span>
      <div className="relative min-w-0">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-fg-subtle"
        >
          {prefix}
        </span>
        <input
          name={name}
          inputMode="decimal"
          required={required}
          className="field pl-11"
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      </div>
      {hint ? <span className="mt-1 block text-xs text-fg-subtle">{hint}</span> : null}
    </label>
  );
}

/**
 * One order placed with the supplier, with the arithmetic shown as it is
 * typed.
 *
 * Several devices can be on it, and shipping, tax and duty are charges on the
 * order rather than on any one of them — so they are shared out across the
 * lines by what each is worth. The figure that matters is what one unit ends
 * up costing once all of that is in it, and nobody should have to work that
 * out on paper.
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

  const [qty, setQty] = useState<Record<string, string>>({});
  const [cost, setCost] = useState<Record<string, string>>({});
  const [shipping, setShipping] = useState("");
  const [tax, setTax] = useState("");
  const [duty, setDuty] = useState("");
  const [invoice, setInvoice] = useState("");
  const [rate, setRate] = useState(defaultRate);

  const active = useMemo(
    () => trackers.filter((t) => Math.trunc(Number(qty[t.id]) || 0) > 0),
    [trackers, qty],
  );

  const sums = useMemo(() => {
    const parsedRate = rateOf(rate);
    if (active.length === 0 || parsedRate === 0) return null;
    return purchaseCosts({
      lines: active.map((t) => ({
        key: t.id,
        quantity: Math.trunc(Number(qty[t.id]) || 0),
        unitCostUsd: cents(cost[t.id] ?? ""),
      })),
      shippingUsd: cents(shipping),
      taxUsd: cents(tax),
      dutyTtd: cents(duty),
      invoiceTotalUsd: invoice.trim() ? cents(invoice) : null,
      rate: parsedRate,
    });
  }, [active, qty, cost, shipping, tax, duty, invoice, rate]);

  if (trackers.length === 0) {
    return (
      <div className="card p-4">
        <p className="text-sm text-fg-muted">
          Add a device first on{" "}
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
        <div>
          <h2 className="font-bold text-fg">What was on the order</h2>
          <p className="mt-0.5 text-sm text-fg-muted">
            Put a quantity against everything on this one supplier order.
          </p>
        </div>

        <ul className="divide-y divide-line">
          {trackers.map((tracker) => {
            const count = Math.trunc(Number(qty[tracker.id]) || 0);
            return (
              <li key={tracker.id} className="space-y-2 py-3">
                <input type="hidden" name="lineTrackerId" value={tracker.id} />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="min-w-0 font-semibold text-fg">{tracker.name}</p>
                  <input
                    name="lineQuantity"
                    type="number"
                    min={0}
                    placeholder="0"
                    aria-label={`How many ${tracker.name}`}
                    className="h-10 w-20 rounded-lg border border-line-strong bg-surface text-center text-sm tabular-nums text-fg"
                    value={qty[tracker.id] ?? ""}
                    onChange={(e) => setQty((p) => ({ ...p, [tracker.id]: e.target.value }))}
                  />
                </div>
                {count > 0 ? (
                  <div className="rounded-xl bg-surface-2 p-3">
                    <MoneyField
                      label="Each one, in US dollars"
                      name="lineUnitCostUsd"
                      prefix="US$"
                      placeholder="25.00"
                      value={cost[tracker.id] ?? ""}
                      onChange={(v) => setCost((p) => ({ ...p, [tracker.id]: v }))}
                      hint={`${count} × ${formatUsd(cents(cost[tracker.id] ?? ""))} = ${formatUsd(count * cents(cost[tracker.id] ?? ""))}`}
                    />
                  </div>
                ) : (
                  <input type="hidden" name="lineUnitCostUsd" value="" />
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <section className="card space-y-3 p-4">
        <div>
          <h2 className="font-bold text-fg">Charges on the whole order</h2>
          <p className="mt-0.5 text-sm text-fg-muted">
            These belong to the order, not to one device, so they are shared across the lines by
            what each is worth.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <MoneyField
            label="Shipping"
            name="shippingUsd"
            prefix="US$"
            placeholder="45.00"
            value={shipping}
            onChange={setShipping}
          />
          <MoneyField
            label="Tax the vendor charged"
            name="taxUsd"
            prefix="US$"
            placeholder="22.50"
            value={tax}
            onChange={setTax}
          />
          <MoneyField
            label="Duty and clearance here"
            name="dutyTtd"
            prefix="TT$"
            placeholder="150.00"
            value={duty}
            onChange={setDuty}
          />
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

        <MoneyField
          label="What the vendor actually charged (optional)"
          name="invoiceTotalUsd"
          prefix="US$"
          placeholder={sums ? (sums.subtotalUsd / 100).toFixed(2) : "517.50"}
          value={invoice}
          onChange={setInvoice}
          hint="Leave this empty unless the invoice disagrees with the figures above. Put the real total in and the difference — a handling fee, a card charge — is carried into the cost instead of going missing."
        />
      </section>

      {sums ? (
        <section className="card space-y-2 p-4">
          <h2 className="font-bold text-fg">So the order cost</h2>
          <dl className="space-y-1.5 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-fg-muted">
                Devices — {sums.units} on {sums.lines.length}{" "}
                {sums.lines.length === 1 ? "line" : "lines"}
              </dt>
              <dd className="tabular-nums text-fg">{formatUsd(sums.goodsUsd)}</dd>
            </div>
            {sums.shippingUsd > 0 ? (
              <div className="flex justify-between gap-3">
                <dt className="text-fg-muted">Shipping</dt>
                <dd className="tabular-nums text-fg">{formatUsd(sums.shippingUsd)}</dd>
              </div>
            ) : null}
            {sums.taxUsd > 0 ? (
              <div className="flex justify-between gap-3">
                <dt className="text-fg-muted">Tax</dt>
                <dd className="tabular-nums text-fg">{formatUsd(sums.taxUsd)}</dd>
              </div>
            ) : null}
            <div className="flex justify-between gap-3 border-t border-line pt-1.5">
              <dt className="text-fg-muted">Comes to</dt>
              <dd className="tabular-nums text-fg">{formatUsd(sums.subtotalUsd)}</dd>
            </div>
            {sums.adjustmentUsd !== 0 ? (
              <div className="flex justify-between gap-3">
                <dt className="font-medium text-warn-fg">
                  {sums.adjustmentUsd > 0 ? "Extra on the invoice" : "Less than the parts"}
                </dt>
                <dd className="font-medium tabular-nums text-warn-fg">
                  {sums.adjustmentUsd > 0 ? "+" : "−"}
                  {formatUsd(Math.abs(sums.adjustmentUsd))}
                </dd>
              </div>
            ) : null}
            <div className="flex justify-between gap-3">
              <dt className="font-semibold text-fg">Paid in US dollars</dt>
              <dd className="font-semibold tabular-nums text-fg">{formatUsd(sums.invoiceUsd)}</dd>
            </div>
            {sums.dutyTtd > 0 ? (
              <div className="flex justify-between gap-3">
                <dt className="text-fg-muted">Duty and clearance</dt>
                <dd className="tabular-nums text-fg">{formatTtd(sums.dutyTtd)}</dd>
              </div>
            ) : null}
            <div className="flex justify-between gap-3 border-t border-line pt-1.5">
              <dt className="font-semibold text-fg">Landed, all in</dt>
              <dd className="text-lg font-bold tabular-nums text-fg">{formatTtd(sums.totalTtd)}</dd>
            </div>
          </dl>

          <div className="mt-2 space-y-2 border-t border-line pt-3">
            <p className="label">Which makes each one cost</p>
            {sums.lines.map((line) => {
              const tracker = trackers.find((t) => t.id === line.key);
              if (!tracker) return null;
              return (
                <div key={line.key} className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="min-w-0 text-sm text-fg">
                    {line.quantity} × {tracker.name}
                  </span>
                  <span className="shrink-0 text-sm tabular-nums text-fg-muted">
                    <span className="font-bold text-fg">{formatTtd(line.unitTtd)}</span> each · sell
                    at{" "}
                    <span className="font-bold text-success">
                      {formatTtd(priceWithMarkup(line.unitTtd, tracker.markupPct))}
                    </span>{" "}
                    ({tracker.markupPct}%)
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      <section className="card space-y-3 p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block min-w-0">
            <span className="label">Ordered on</span>
            <input name="boughtOn" type="date" className="field" defaultValue={defaultBoughtOn} />
          </label>
          <label className="block min-w-0">
            <span className="label">Invoice or supplier (optional)</span>
            <input name="reference" className="field" placeholder="INV-4417" />
          </label>
        </div>
        <label className="block">
          <span className="label">Notes (optional)</span>
          <input name="notes" className="field" placeholder="Held at customs a week" />
        </label>
      </section>

      {state.error ? (
        <p role="alert" className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">
          {state.error}
        </p>
      ) : null}
      {state.ok && state.message ? (
        <p className="text-sm font-medium text-success">Saved · {state.message}</p>
      ) : null}

      <Submit lines={active.length} />
    </form>
  );
}
