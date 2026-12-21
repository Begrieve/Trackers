"use client";

import { useActionState, useEffect, useState } from "react";
import { useFormStatus } from "react-dom";

import { formatMoney } from "@/lib/money";
import type { ActionState } from "@/actions/customers";

/**
 * Taking something off an order's total.
 *
 * The same card on every area's order page: the prices stay as they were
 * sold, and what came off is recorded beside them with the reason. Written
 * once and handed its area's save action, so kimchi, trackers and art cannot
 * drift into three different ways of saying the same thing.
 */

type SaveReduction = (prev: ActionState, formData: FormData) => Promise<ActionState>;

function Save() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn-primary" disabled={pending}>
      {pending ? "Saving…" : "Save"}
    </button>
  );
}

export function ReductionForm({
  orderId,
  subtotal,
  reductionTtd,
  reductionReason,
  action,
  placeholder = "one glass chipped",
}: {
  orderId: string;
  /** What the lines come to before anything is taken off, in TT cents. */
  subtotal: number;
  reductionTtd: number;
  reductionReason: string | null;
  action: SaveReduction;
  placeholder?: string;
}) {
  const [state, formAction] = useActionState<ActionState, FormData>(action, {});
  const [open, setOpen] = useState(false);

  // Keyed on the whole state object rather than on ok, which stays true from
  // one save to the next and would slam the form shut as it reopened.
  useEffect(() => {
    if (state.ok) setOpen(false);
  }, [state]);

  const has = reductionTtd > 0;

  if (!open) {
    return (
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-bold text-fg">Taken off the total</p>
          <p className="mt-0.5 text-sm text-fg-muted">
            {has ? (
              <>
                <span className="font-semibold text-fg">{formatMoney(reductionTtd)}</span> off
                {reductionReason ? ` — ${reductionReason}` : ""}
              </>
            ) : (
              "Nothing — the full price was charged."
            )}
          </p>
          {!has ? (
            <p className="mt-1 text-xs text-fg-subtle">
              For something that went out damaged, or a price you dropped. The prices on the lines
              stay as they are.
            </p>
          ) : null}
        </div>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="btn-secondary shrink-0 text-sm"
        >
          {has ? "Change it" : "Take something off"}
        </button>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="orderId" value={orderId} />

      <div>
        <p className="font-bold text-fg">Taken off the total</p>
        <p className="mt-0.5 text-sm text-fg-muted">
          The order comes to {formatMoney(subtotal)} at the prices on the lines. Put in what you
          actually knocked off it.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[9rem_1fr]">
        <label className="block min-w-0">
          <span className="label">Off the total (TT$)</span>
          <input
            name="amount"
            inputMode="decimal"
            className="field"
            defaultValue={has ? (reductionTtd / 100).toFixed(2) : ""}
            placeholder="25.00"
            autoFocus
          />
        </label>
        <label className="block min-w-0">
          <span className="label">Why</span>
          <input
            name="reason"
            className="field"
            defaultValue={reductionReason ?? ""}
            placeholder={placeholder}
            maxLength={200}
          />
        </label>
      </div>

      <p className="text-xs text-fg-subtle">
        Leave the amount blank to charge the full price again. Profit follows what was actually
        charged, so an order reduced and paid still counts as settled.
      </p>

      {state.error ? (
        <p role="alert" className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">
          {state.error}
        </p>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <Save />
        <button type="button" className="btn-secondary" onClick={() => setOpen(false)}>
          Cancel
        </button>
      </div>
    </form>
  );
}
