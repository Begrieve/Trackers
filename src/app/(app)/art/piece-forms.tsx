"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";

import { saveArtPiece } from "@/actions/art";
import type { ActionState } from "@/actions/customers";

export type PieceRow = {
  id: string;
  name: string;
  description: string | null;
  active: boolean;
  usualPriceTtd: number | null;
  usualMaterialsTtd: number | null;
};

function Submit({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn-primary" disabled={pending}>
      {pending ? "Saving…" : label}
    </button>
  );
}

function Money({
  label,
  name,
  value,
  hint,
}: {
  label: string;
  name: string;
  value: number | null;
  hint: string;
}) {
  return (
    <label className="block min-w-0">
      <span className="label">{label}</span>
      <div className="relative min-w-0">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-fg-subtle"
        >
          TT$
        </span>
        <input
          name={name}
          inputMode="decimal"
          className="field pl-11"
          defaultValue={value === null ? "" : (value / 100).toFixed(2)}
          placeholder="—"
        />
      </div>
      <span className="mt-1 block text-xs text-fg-subtle">{hint}</span>
    </label>
  );
}

function Fields({ piece }: { piece?: PieceRow }) {
  return (
    <>
      <label className="block min-w-0 sm:col-span-2">
        <span className="label">What it is</span>
        <input
          name="name"
          required
          className="field"
          defaultValue={piece?.name ?? ""}
          placeholder="Painted bottle"
          autoFocus
        />
      </label>
      <label className="block min-w-0 sm:col-span-2">
        <span className="label">Notes (optional)</span>
        <input
          name="description"
          className="field"
          defaultValue={piece?.description ?? ""}
          placeholder="Wine bottles, acrylic and varnish"
        />
      </label>
      <Money
        label="Usual price"
        name="usualPriceTtd"
        value={piece?.usualPriceTtd ?? null}
        hint="A starting point. Every piece is priced on the day."
      />
      <Money
        label="Usual cost of the blank"
        name="usualMaterialsTtd"
        value={piece?.usualMaterialsTtd ?? null}
        hint="What the bottle or bag costs you. Nothing when the client brings their own."
      />
    </>
  );
}

export function AddPiece() {
  const [open, setOpen] = useState(false);
  const [state, formAction] = useActionState<ActionState, FormData>(saveArtPiece, {});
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
        + Add something she makes
      </button>
    );
  }

  return (
    <form ref={ref} action={formAction} className="card w-full space-y-3 p-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Fields />
      </div>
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

export function EditPiece({ piece }: { piece: PieceRow }) {
  const [open, setOpen] = useState(false);
  const [state, formAction] = useActionState<ActionState, FormData>(saveArtPiece, {});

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
      <input type="hidden" name="id" value={piece.id} />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Fields piece={piece} />
      </div>
      <label className="flex items-center gap-2 text-sm text-fg-muted">
        <input
          type="checkbox"
          name="active"
          defaultChecked={piece.active}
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
