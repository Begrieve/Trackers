"use client";

import { useActionState, useEffect, useRef } from "react";
import { useFormStatus } from "react-dom";

import { addTrackerPayment } from "@/actions/trackers";
import { PAYMENT_METHODS, PAYMENT_METHOD_LABEL } from "@/lib/payment-methods";
import type { ActionState } from "@/actions/customers";

function Submit() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn-primary" disabled={pending}>
      {pending ? "Saving…" : "Record payment"}
    </button>
  );
}

export function TrackerPaymentForm({
  orderId,
  suggested,
  defaultPaidAt,
}: {
  orderId: string;
  /** What is still owed, in TT cents — the amount usually being handed over. */
  suggested: number;
  defaultPaidAt: string;
}) {
  const [state, formAction] = useActionState<ActionState, FormData>(addTrackerPayment, {});
  const ref = useRef<HTMLFormElement>(null);

  // Keyed on the whole state object: ok stays true from one payment to the
  // next, so keying on it would leave the last amount sitting in the box.
  useEffect(() => {
    if (state.ok) ref.current?.reset();
  }, [state]);

  return (
    <form ref={ref} action={formAction} className="space-y-3">
      <input type="hidden" name="orderId" value={orderId} />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <label className="block min-w-0">
          <span className="label">Amount (TT$)</span>
          <input
            name="amount"
            inputMode="decimal"
            required
            className="field"
            defaultValue={suggested > 0 ? (suggested / 100).toFixed(2) : ""}
            placeholder="275.86"
          />
        </label>
        <label className="block min-w-0">
          <span className="label">How</span>
          <select name="method" className="field" defaultValue="CASH">
            {PAYMENT_METHODS.map((m) => (
              <option key={m} value={m}>
                {PAYMENT_METHOD_LABEL[m]}
              </option>
            ))}
          </select>
        </label>
        <label className="block min-w-0">
          <span className="label">When</span>
          <input name="paidAt" type="date" className="field" defaultValue={defaultPaidAt} />
        </label>
      </div>

      <label className="block">
        <span className="label">Note (optional)</span>
        <input name="note" className="field" placeholder="Paid at the door" />
      </label>

      {state.error ? (
        <p role="alert" className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">
          {state.error}
        </p>
      ) : null}

      <Submit />
    </form>
  );
}
