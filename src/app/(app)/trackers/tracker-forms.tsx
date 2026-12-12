"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";

import { saveTracker } from "@/actions/trackers";
import { formatTtd, markupOf, priceWithMarkup } from "@/lib/trackers";
import type { ActionState } from "@/actions/customers";

export type TrackerFormRow = {
  id: string;
  name: string;
  description: string | null;
  active: boolean;
  markupPct: number;
  lastUnitCostTtd: number | null;
  priceTtd: number | null;
  imageUrl: string | null;
  specs: string | null;
  vendorUrl: string | null;
};

/** The parts that only the printed sheet cares about. */
function SheetFields({ tracker }: { tracker?: TrackerFormRow }) {
  return (
    <>
      <label className="block min-w-0 sm:col-span-2">
        <span className="label">Picture (web address)</span>
        <input
          name="imageUrl"
          className="field"
          defaultValue={tracker?.imageUrl ?? ""}
          placeholder="https://…/photo.png"
        />
      </label>
      <label className="block min-w-0 sm:col-span-2">
        <span className="label">Specifications</span>
        <textarea
          name="specs"
          rows={6}
          className="field font-mono text-xs"
          defaultValue={tracker?.specs ?? ""}
          placeholder={"Works with: Apple Find My or Google Find Hub\nBattery: Rechargeable, up to 12 months a charge\nWater resistance: IPX6"}
        />
        <span className="mt-1 block text-xs text-fg-subtle">
          One a line, as <strong className="font-semibold">Label: value</strong>. Matching labels
          line up as rows on the comparison sheet. A line with no label shows as a plain bullet.
        </span>
      </label>
      <label className="block min-w-0 sm:col-span-2">
        <span className="label">Vendor page (optional)</span>
        <input
          name="vendorUrl"
          className="field"
          defaultValue={tracker?.vendorUrl ?? ""}
          placeholder="https://pebblebee.com/products/clip-5"
        />
      </label>
    </>
  );
}

function Submit({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn-primary" disabled={pending}>
      {pending ? "Saving…" : label}
    </button>
  );
}

/**
 * Price and mark-up together, because they are two answers to one question
 * and only one of them can win.
 *
 * Leave the price empty and the mark-up sets it. Type a price and that is
 * the price — the mark-up stops deciding anything and just reports what the
 * price you chose actually earns you.
 */
function PriceFields({
  markup,
  priceTtd,
  lastUnitCostTtd,
}: {
  markup: number;
  priceTtd: number | null;
  lastUnitCostTtd: number | null;
}) {
  const [pct, setPct] = useState(String(markup));
  const [price, setPrice] = useState(priceTtd === null ? "" : (priceTtd / 100).toFixed(2));

  const parsedPct = Number(pct);
  const pctUsable = Number.isFinite(parsedPct) && parsedPct >= 0;
  const typed = price.trim();
  const parsedPrice = Number(typed.replace(/[$,\s]/g, ""));
  const priceUsable = typed !== "" && Number.isFinite(parsedPrice) && parsedPrice >= 0;
  const priceCents = priceUsable ? Math.round(parsedPrice * 100) : null;

  const fromMarkup =
    lastUnitCostTtd !== null && pctUsable
      ? priceWithMarkup(lastUnitCostTtd, Math.round(parsedPct))
      : null;
  const earns =
    lastUnitCostTtd !== null && priceCents !== null ? markupOf(lastUnitCostTtd, priceCents) : null;

  return (
    <>
      <label className="block min-w-0">
        <span className="label">Price (optional)</span>
        <div className="relative min-w-0">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-fg-subtle"
          >
            TT$
          </span>
          <input
            name="priceTtd"
            inputMode="decimal"
            className="field pl-11"
            placeholder={fromMarkup === null ? "330.00" : (fromMarkup / 100).toFixed(2)}
            value={price}
            onChange={(e) => setPrice(e.target.value)}
          />
        </div>
        <span className="mt-1 block text-xs text-fg-subtle">
          {priceUsable
            ? earns === null
              ? "This is what you charge. Nothing bought in yet to measure it against."
              : `This is what you charge — ${earns}% on what one costs you.`
            : "Leave empty and the mark-up below sets the price."}
        </span>
      </label>

      <label className="block min-w-0">
        <span className="label">Mark-up</span>
        <div className="relative min-w-0">
          <input
            name="markupPct"
            inputMode="numeric"
            required
            className="field pr-8"
            value={pct}
            onChange={(e) => setPct(e.target.value)}
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-fg-subtle"
          >
            %
          </span>
        </div>
        <span className="mt-1 block text-xs text-fg-subtle">
          {priceUsable
            ? "Not used while a price is set above."
            : fromMarkup === null
              ? "Added to what a unit costs you, landed."
              : `Last cost ${formatTtd(lastUnitCostTtd!)} → sell at ${formatTtd(fromMarkup)}`}
        </span>
      </label>
    </>
  );
}

export function AddTracker() {
  const [open, setOpen] = useState(false);
  const [state, formAction] = useActionState<ActionState, FormData>(saveTracker, {});
  const ref = useRef<HTMLFormElement>(null);

  // Keyed on the whole state object: ok stays true from one save to the next.
  useEffect(() => {
    if (state.ok) {
      ref.current?.reset();
      setOpen(false);
    }
  }, [state]);

  if (!open) {
    return (
      <button type="button" className="btn-primary" onClick={() => setOpen(true)}>
        + Add a tracker
      </button>
    );
  }

  return (
    <form ref={ref} action={formAction} className="card w-full space-y-3 p-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="block min-w-0 sm:col-span-2">
          <span className="label">What it is called</span>
          <input name="name" required className="field" placeholder="GPS tracker — wired" autoFocus />
        </label>
        <label className="block min-w-0">
          <span className="label">Notes (optional)</span>
          <input name="description" className="field" placeholder="4G, waterproof" />
        </label>
        <PriceFields markup={30} priceTtd={null} lastUnitCostTtd={null} />
        <SheetFields />
      </div>

      {state.error ? (
        <p role="alert" className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">
          {state.error}
        </p>
      ) : null}

      <div className="flex gap-2">
        <Submit label="Save tracker" />
        <button type="button" className="btn-secondary" onClick={() => setOpen(false)}>
          Cancel
        </button>
      </div>
    </form>
  );
}

/** One line until opened, the way a jar size reads on the Products page. */
export function EditTracker({ tracker }: { tracker: TrackerFormRow }) {
  const [open, setOpen] = useState(false);
  const [state, formAction] = useActionState<ActionState, FormData>(saveTracker, {});

  useEffect(() => {
    if (state.ok) setOpen(false);
  }, [state]);

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="shrink-0 rounded-lg px-2 py-1 text-sm font-semibold text-brand hover:bg-surface-2"
      >
        Edit
      </button>
    );
  }

  return (
    <form action={formAction} className="mt-3 w-full space-y-3 border-t border-line pt-3">
      <input type="hidden" name="id" value={tracker.id} />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="block min-w-0 sm:col-span-2">
          <span className="label">What it is called</span>
          <input name="name" required className="field" defaultValue={tracker.name} autoFocus />
        </label>
        <label className="block min-w-0">
          <span className="label">Notes (optional)</span>
          <input name="description" className="field" defaultValue={tracker.description ?? ""} />
        </label>
        <PriceFields
          markup={tracker.markupPct}
          priceTtd={tracker.priceTtd}
          lastUnitCostTtd={tracker.lastUnitCostTtd}
        />
        <SheetFields tracker={tracker} />
      </div>

      <label className="flex items-center gap-2 text-sm text-fg-muted">
        <input
          type="checkbox"
          name="active"
          defaultChecked={tracker.active}
          className="h-4 w-4 accent-brand"
        />
        Offer this on new orders
      </label>

      {state.error ? (
        <p role="alert" className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">
          {state.error}
        </p>
      ) : null}

      <div className="flex gap-2">
        <Submit label="Save" />
        <button type="button" className="btn-secondary" onClick={() => setOpen(false)}>
          Cancel
        </button>
      </div>
    </form>
  );
}
