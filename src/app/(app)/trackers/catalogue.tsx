"use client";

import { sizedImage } from "@/lib/specs";

import { useActionState, useEffect, useState } from "react";
import { useFormStatus } from "react-dom";

import { importFromCatalogue } from "@/actions/trackers";
import { PEBBLEBEE } from "@/lib/pebblebee";
import { formatUsd } from "@/lib/trackers";
import type { ActionState } from "@/actions/customers";

function Submit({ count }: { count: number }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn-primary" disabled={pending || count === 0}>
      {pending
        ? "Adding…"
        : count === 0
          ? "Pick some"
          : `Add ${count} ${count === 1 ? "device" : "devices"}`}
    </button>
  );
}

/**
 * Pick the devices you stock out of the vendor's range.
 *
 * Typing a spec sheet by hand is how spec sheets end up wrong, so the name,
 * picture, blurb and specifications come across as the vendor states them,
 * all editable afterwards. Your mark-up is never touched: that is your
 * decision, not theirs.
 */
export function Catalogue({ alreadyHave }: { alreadyHave: string[] }) {
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [state, formAction] = useActionState<ActionState, FormData>(importFromCatalogue, {});

  // Keyed on the whole state object: ok stays true from one import to the next.
  useEffect(() => {
    if (state.ok) {
      setPicked([]);
      setOpen(false);
    }
  }, [state]);

  if (!open) {
    return (
      <button type="button" className="btn-secondary" onClick={() => setOpen(true)}>
        Add from the Pebblebee range
      </button>
    );
  }

  const toggle = (handle: string) =>
    setPicked((prev) =>
      prev.includes(handle) ? prev.filter((h) => h !== handle) : [...prev, handle],
    );

  return (
    <form action={formAction} className="card w-full space-y-3 p-4">
      <div>
        <h2 className="font-bold text-fg">The Pebblebee range</h2>
        <p className="mt-0.5 text-sm text-fg-muted">
          Tick what you stock. The picture, the blurb and the specifications come across as
          Pebblebee states them, and you can change any of it afterwards. Your mark-up is left
          alone.
        </p>
      </div>

      <ul className="divide-y divide-line">
        {PEBBLEBEE.map((item) => {
          const have = alreadyHave.includes(item.handle);
          const on = picked.includes(item.handle);
          return (
            <li key={item.handle}>
              <label className="flex cursor-pointer items-start gap-3 py-3">
                <input
                  type="checkbox"
                  name="handle"
                  value={item.handle}
                  checked={on}
                  onChange={() => toggle(item.handle)}
                  className="mt-1 h-4 w-4 shrink-0 accent-brand"
                />
                {/* The vendor's own photograph, from their CDN. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={sizedImage(item.imageUrl, 120)!}
                  alt=""
                  className="h-12 w-12 shrink-0 rounded-lg bg-surface-2 object-contain p-1"
                  loading="lazy"
                />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-baseline gap-x-2">
                    <span className="font-semibold text-fg">{item.name}</span>
                    <span className="text-sm text-fg-muted">
                      {formatUsd(item.listPriceUsd)} list
                    </span>
                    {have ? (
                      <span className="pill bg-surface-2 text-fg-muted ring-line">
                        already added
                      </span>
                    ) : null}
                  </span>
                  <span className="mt-0.5 block text-sm text-fg-muted">{item.blurb}</span>
                </span>
              </label>
            </li>
          );
        })}
      </ul>

      <p className="text-xs text-fg-subtle">
        Pictures and specifications are Pebblebee&apos;s, shown from their own site. Worth being
        an authorised reseller before putting them on something you hand out.
      </p>

      {state.error ? (
        <p role="alert" className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">
          {state.error}
        </p>
      ) : null}

      <div className="flex gap-2">
        <Submit count={picked.length} />
        <button type="button" className="btn-secondary" onClick={() => setOpen(false)}>
          Cancel
        </button>
      </div>
    </form>
  );
}
