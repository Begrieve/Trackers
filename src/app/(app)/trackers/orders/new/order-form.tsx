"use client";

import { useActionState, useMemo, useState } from "react";
import { useFormStatus } from "react-dom";
import Link from "next/link";

import { createTrackerOrder } from "@/actions/trackers";
import { formatTtd, markupOf, priceWithMarkup } from "@/lib/trackers";
import { PAYMENT_METHODS, PAYMENT_METHOD_LABEL } from "@/lib/payment-methods";
import type { ActionState } from "@/actions/customers";

export type SellableTracker = {
  id: string;
  name: string;
  markupPct: number;
  /** A price decided outright. Beats the mark-up, exactly as the server
   *  does it — the box must show the figure that will actually be saved. */
  priceTtd: number | null;
  inStock: number;
  /** Landed cost a unit from the newest purchase, TT cents. Null if none. */
  unitCostTtd: number | null;
};

export type PersonOption = { id: string; name: string };

/**
 * Disabled only when nothing has been asked for at all. A line with a
 * quantity but no price yet is a different thing from an empty order: it
 * happens whenever a tracker has nothing bought in behind it, and the cost
 * has still to be typed. Leaving the button dead there strands you with no
 * way to find out what is missing.
 */
function Submit({ lines, total }: { lines: number; total: number }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn-primary w-full sm:w-auto" disabled={pending || lines === 0}>
      {pending
        ? "Saving…"
        : lines === 0
          ? "Add a tracker"
          : total > 0
            ? `Save order · ${formatTtd(total)}`
            : "Save order"}
    </button>
  );
}

function cents(value: string) {
  const n = Number(value.replace(/[$,\s]/g, ""));
  return Number.isFinite(n) ? Math.round(n * 100) : 0;
}

type Line = { quantity: string; price: string; cost: string };

/**
 * A tracker order.
 *
 * The price box starts at landed cost plus the mark-up and can be changed on
 * the spot, because a price is a negotiation and a stored default is only a
 * starting point. Whatever it ends up as, the margin is shown beside it, so
 * nobody discounts past cost without seeing it happen.
 */
export function TrackerOrderForm({
  trackers,
  people,
  defaultOrderedAt,
}: {
  trackers: SellableTracker[];
  people: PersonOption[];
  defaultOrderedAt: string;
}) {
  const [state, formAction] = useActionState<ActionState, FormData>(createTrackerOrder, {});
  const [lines, setLines] = useState<Record<string, Line>>({});
  const [prepaid, setPrepaid] = useState("");

  const blank: Line = { quantity: "", price: "", cost: "" };
  const set = (id: string, patch: Partial<Line>) =>
    setLines((prev) => ({ ...prev, [id]: { ...blank, ...prev[id], ...patch } }));

  const priceFor = (t: SellableTracker, line: Line | undefined) => {
    if (line?.price.trim()) return cents(line.price);
    if (t.priceTtd !== null) return t.priceTtd;
    const cost = line?.cost.trim() ? cents(line.cost) : t.unitCostTtd;
    return cost === null ? 0 : priceWithMarkup(cost, t.markupPct);
  };
  const costFor = (t: SellableTracker, line: Line | undefined) =>
    line?.cost.trim() ? cents(line.cost) : (t.unitCostTtd ?? 0);

  const lineCount = useMemo(
    () =>
      trackers.filter((t) => Math.trunc(Number(lines[t.id]?.quantity) || 0) > 0).length,
    [trackers, lines],
  );

  const total = useMemo(
    () =>
      trackers.reduce((sum, t) => {
        const line = lines[t.id];
        const qty = Math.max(Math.trunc(Number(line?.quantity) || 0), 0);
        return sum + qty * priceFor(t, line);
      }, 0),
    // priceFor is pure over these inputs
    [trackers, lines],
  );

  if (trackers.length === 0) {
    return (
      <div className="card p-4">
        <p className="text-sm text-fg-muted">
          No trackers to sell yet.{" "}
          <Link href="/trackers" className="font-semibold text-danger underline">
            Add one
          </Link>{" "}
          and record what you paid for it.
        </p>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-4">
      <section className="card space-y-3 p-4">
        <h2 className="font-bold text-fg">Who is it for?</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block min-w-0">
            <span className="label">Someone you know</span>
            <select name="customerId" className="field" defaultValue="">
              <option value="">Choose a person…</option>
              {people.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block min-w-0">
            <span className="label">…or a new name</span>
            <input name="newCustomerName" className="field" placeholder="Shawn Lee Lum" />
          </label>
          <label className="block min-w-0">
            <span className="label">Ordered on</span>
            <input name="orderedAt" type="date" className="field" defaultValue={defaultOrderedAt} />
          </label>
          <label className="block min-w-0">
            <span className="label">Wanted by (optional)</span>
            <input name="dueAt" type="date" className="field" />
          </label>
        </div>
      </section>

      <section className="card space-y-1 p-4">
        <h2 className="font-bold text-fg">What are they buying?</h2>
        <p className="mb-2 text-sm text-fg-muted">
          The price starts at cost plus the mark-up. Change it and the margin updates beside it.
        </p>

        <ul className="divide-y divide-line">
          {trackers.map((tracker) => {
            const line = lines[tracker.id];
            const qty = Math.max(Math.trunc(Number(line?.quantity) || 0), 0);
            const cost = costFor(tracker, line);
            const price = priceFor(tracker, line);
            const pct = markupOf(cost, price);
            const noCost = tracker.unitCostTtd === null && !line?.cost.trim();

            return (
              <li key={tracker.id} className="space-y-2 py-3">
                <input type="hidden" name="trackerId" value={tracker.id} />
                <input type="hidden" name="buyId" value="" />

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-fg">{tracker.name}</p>
                    <p className="text-xs text-fg-muted">
                      {tracker.inStock} in stock ·{" "}
                      {tracker.unitCostTtd === null
                        ? "no purchase recorded"
                        : `costs ${formatTtd(tracker.unitCostTtd)}`}
                    </p>
                  </div>
                  <input
                    name="quantity"
                    type="number"
                    min={0}
                    placeholder="0"
                    aria-label={`How many ${tracker.name}`}
                    className="h-10 w-20 rounded-lg border border-line-strong bg-surface text-center text-sm tabular-nums text-fg"
                    value={line?.quantity ?? ""}
                    onChange={(e) => set(tracker.id, { quantity: e.target.value })}
                  />
                </div>

                {qty > 0 ? (
                  <div className="grid grid-cols-1 gap-2 rounded-xl bg-surface-2 p-3 sm:grid-cols-2">
                    {noCost ? (
                      <label className="block min-w-0 sm:col-span-2">
                        <span className="label">What did this one cost you? (TT$)</span>
                        <input
                          name="unitCostTtd"
                          inputMode="decimal"
                          className="field"
                          placeholder="212.20"
                          value={line?.cost ?? ""}
                          onChange={(e) => set(tracker.id, { cost: e.target.value })}
                        />
                        <span className="mt-1 block text-xs text-fg-subtle">
                          Nothing bought in for this one, so there is no cost to go on. Type what
                          this one cost you, landed.
                        </span>
                      </label>
                    ) : (
                      <input type="hidden" name="unitCostTtd" value={line?.cost ?? ""} />
                    )}

                    <label className="block min-w-0">
                      <span className="label">Price each (TT$)</span>
                      <input
                        name="unitPriceTtd"
                        inputMode="decimal"
                        className="field"
                        placeholder={(price / 100).toFixed(2)}
                        value={line?.price ?? ""}
                        onChange={(e) => set(tracker.id, { price: e.target.value })}
                      />
                    </label>

                    <div className="min-w-0 self-end">
                      <p className="label">Line</p>
                      <p className="text-lg font-bold tabular-nums text-fg">
                        {formatTtd(qty * price)}
                      </p>
                      <p
                        className={`text-xs font-medium ${
                          pct !== null && pct < 0 ? "text-danger" : "text-fg-muted"
                        }`}
                      >
                        {pct === null
                          ? "no cost to measure against"
                          : `${pct}% mark-up · ${formatTtd(qty * (price - cost))} profit`}
                      </p>
                    </div>
                  </div>
                ) : (
                  <>
                    <input type="hidden" name="unitPriceTtd" value="" />
                    <input type="hidden" name="unitCostTtd" value="" />
                  </>
                )}
              </li>
            );
          })}
        </ul>

        <div className="mt-2 flex items-center justify-between border-t border-line pt-3">
          <span className="text-sm font-semibold text-fg-muted">Order total</span>
          <span className="text-xl font-bold tabular-nums text-fg">{formatTtd(total)}</span>
        </div>
      </section>

      <section className="card space-y-3 p-4">
        <h2 className="font-bold text-fg">Anything paid or handed over already?</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block min-w-0">
            <span className="label">Paid now (optional, TT$)</span>
            <input
              name="prepaidAmount"
              inputMode="decimal"
              className="field"
              placeholder="0.00"
              value={prepaid}
              onChange={(e) => setPrepaid(e.target.value)}
            />
          </label>
          <label className="block min-w-0">
            <span className="label">How</span>
            <select name="prepaidMethod" className="field" defaultValue="CASH">
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>
                  {PAYMENT_METHOD_LABEL[m]}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="flex items-center gap-2 text-sm text-fg-muted">
          <input type="checkbox" name="delivered" className="h-4 w-4 accent-brand" />
          Already handed over
        </label>

        <label className="block">
          <span className="label">Notes (optional)</span>
          <input name="notes" className="field" placeholder="Wants it fitted" />
        </label>
      </section>

      {state.error ? (
        <p role="alert" className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">
          {state.error}
        </p>
      ) : null}

      <div className="flex flex-wrap gap-3">
        <Submit lines={lineCount} total={total} />
        <Link href="/trackers/orders" className="btn-secondary">
          Cancel
        </Link>
      </div>
    </form>
  );
}
