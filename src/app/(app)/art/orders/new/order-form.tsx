"use client";

import { useActionState, useMemo, useState } from "react";
import { useFormStatus } from "react-dom";
import Link from "next/link";

import { createArtOrder } from "@/actions/art";
import { formatMoney } from "@/lib/money";
import { PAYMENT_METHODS, PAYMENT_METHOD_LABEL } from "@/lib/payment-methods";
import type { ActionState } from "@/actions/customers";

export type SellablePiece = {
  id: string;
  name: string;
  usualPriceTtd: number | null;
  usualMaterialsTtd: number | null;
};

export type PersonOption = { id: string; name: string };

function Submit({ lines, total }: { lines: number; total: number }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn-primary w-full sm:w-auto" disabled={pending || lines === 0}>
      {pending
        ? "Saving…"
        : lines === 0
          ? "Add a piece"
          : total > 0
            ? `Save order · ${formatMoney(total)}`
            : "Save order"}
    </button>
  );
}

function cents(value: string) {
  const n = Number(value.replace(/[$,\s]/g, ""));
  return Number.isFinite(n) ? Math.round(n * 100) : 0;
}

type Line = { quantity: string; detail: string; price: string; materials: string; supplied: boolean };

const BLANK: Line = { quantity: "", detail: "", price: "", materials: "", supplied: false };

/**
 * A commission.
 *
 * Every piece is its own thing — its own description, its own price, its own
 * blank — so the line is where the detail lives, not the product list. The
 * usual price only fills the box in; it never decides anything.
 */
export function ArtOrderForm({
  pieces,
  people,
  defaultOrderedAt,
}: {
  pieces: SellablePiece[];
  people: PersonOption[];
  defaultOrderedAt: string;
}) {
  const [state, formAction] = useActionState<ActionState, FormData>(createArtOrder, {});
  const [lines, setLines] = useState<Record<string, Line>>({});
  // A kind of piece she has not painted before, typed here rather than added
  // to her list first — the same way a person who is not in the book yet gets
  // a name typed into the box above.
  const [fresh, setFresh] = useState({ ...BLANK, name: "" });

  const set = (id: string, patch: Partial<Line>) =>
    setLines((prev) => ({ ...prev, [id]: { ...BLANK, ...prev[id], ...patch } }));

  const priceOf = (piece: SellablePiece, line: Line | undefined) =>
    line?.price.trim() ? cents(line.price) : (piece.usualPriceTtd ?? 0);

  const materialsOf = (piece: SellablePiece, line: Line | undefined) => {
    if (line?.supplied) return 0;
    return line?.materials.trim() ? cents(line.materials) : (piece.usualMaterialsTtd ?? 0);
  };

  const active = useMemo(
    () => pieces.filter((p) => Math.trunc(Number(lines[p.id]?.quantity) || 0) > 0),
    [pieces, lines],
  );

  const freshQty = Math.max(Math.trunc(Number(fresh.quantity) || 0), 0);
  const freshCounts = fresh.name.trim().length > 0 && freshQty > 0;
  const freshPrice = cents(fresh.price);
  const freshMaterials = fresh.supplied ? 0 : cents(fresh.materials);

  const total = useMemo(
    () =>
      active.reduce((sum, piece) => {
        const line = lines[piece.id];
        return sum + Math.trunc(Number(line?.quantity) || 0) * priceOf(piece, line);
      }, 0) + (freshCounts ? freshQty * freshPrice : 0),
    [active, lines, freshCounts, freshQty, freshPrice],
  );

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
            <input name="newCustomerName" className="field" placeholder="Ann Marie" />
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
        <h2 className="font-bold text-fg">What is she painting?</h2>
        <p className="mb-2 text-sm text-fg-muted">
          Set a count against whatever is in this order, then say what it is and what you are
          charging.
        </p>

        <ul className="divide-y divide-line">
          {pieces.map((piece) => {
            const line = lines[piece.id];
            const qty = Math.max(Math.trunc(Number(line?.quantity) || 0), 0);
            const price = priceOf(piece, line);
            const materials = materialsOf(piece, line);
            const profit = qty * (price - materials);

            return (
              <li key={piece.id} className="space-y-2 py-3">
                {/*
                  One value per piece, whatever the row happens to be showing.
                  The form posts these as parallel lists read off by position,
                  and a control that is unticked or disabled posts nothing at
                  all — which silently shifted every piece after it onto the
                  wrong line. So the visible boxes are display only, and what
                  is actually sent is written out here.
                */}
                <input type="hidden" name="pieceId" value={piece.id} />
                <input type="hidden" name="detail" value={qty > 0 ? (line?.detail ?? "") : ""} />
                <input
                  type="hidden"
                  name="unitPriceTtd"
                  value={qty > 0 ? (line?.price ?? "") : ""}
                />
                <input
                  type="hidden"
                  name="materialsTtd"
                  value={qty > 0 && !line?.supplied ? (line?.materials ?? "") : ""}
                />
                <input
                  type="hidden"
                  name="clientSupplied"
                  value={qty > 0 && line?.supplied ? "on" : ""}
                />

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-fg">{piece.name}</p>
                    <p className="text-xs text-fg-muted">
                      {piece.usualPriceTtd === null
                        ? "priced per piece"
                        : `usually ${formatMoney(piece.usualPriceTtd)}`}
                    </p>
                  </div>
                  <input
                    name="quantity"
                    type="number"
                    min={0}
                    placeholder="0"
                    aria-label={`How many ${piece.name}`}
                    className="h-10 w-20 rounded-lg border border-line-strong bg-surface text-center text-sm tabular-nums text-fg"
                    value={line?.quantity ?? ""}
                    onChange={(e) => set(piece.id, { quantity: e.target.value })}
                  />
                </div>

                {qty > 0 ? (
                  <div className="space-y-3 rounded-xl bg-surface-2 p-3">
                    <label className="block min-w-0">
                      <span className="label">What is it?</span>
                      <input
                        className="field"
                        placeholder="Blue bottle with hibiscus, for Ann"
                        value={line?.detail ?? ""}
                        onChange={(e) => set(piece.id, { detail: e.target.value })}
                      />
                    </label>

                    <label className="flex items-center gap-2 text-sm text-fg-muted">
                      <input
                        type="checkbox"
                        checked={line?.supplied ?? false}
                        onChange={(e) => set(piece.id, { supplied: e.target.checked })}
                        className="h-4 w-4 accent-brand"
                      />
                      The client is bringing their own
                    </label>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <label className="block min-w-0">
                        <span className="label">Price each (TT$)</span>
                        <input
                          inputMode="decimal"
                          className="field"
                          placeholder={
                            piece.usualPriceTtd === null
                              ? "250.00"
                              : (piece.usualPriceTtd / 100).toFixed(2)
                          }
                          value={line?.price ?? ""}
                          onChange={(e) => set(piece.id, { price: e.target.value })}
                        />
                      </label>

                      <label className="block min-w-0">
                        <span className="label">Blank cost each (TT$)</span>
                        <input
                          inputMode="decimal"
                          className="field"
                          disabled={line?.supplied ?? false}
                          placeholder={
                            line?.supplied
                              ? "nothing to buy"
                              : piece.usualMaterialsTtd === null
                                ? "0.00"
                                : (piece.usualMaterialsTtd / 100).toFixed(2)
                          }
                          value={line?.supplied ? "" : (line?.materials ?? "")}
                          onChange={(e) => set(piece.id, { materials: e.target.value })}
                        />
                      </label>

                      <div className="min-w-0 self-end">
                        <p className="label">Line</p>
                        <p className="text-lg font-bold tabular-nums text-fg">
                          {formatMoney(qty * price)}
                        </p>
                        <p
                          className={`text-xs font-medium ${profit < 0 ? "text-danger" : "text-fg-muted"}`}
                        >
                          {formatMoney(profit)} profit
                          {line?.supplied ? " · their own blank" : ""}
                        </p>
                      </div>
                    </div>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>

        <div className="mt-2 space-y-3 rounded-xl border border-dashed border-line-strong p-3">
          <div>
            <p className="font-semibold text-fg">…or something she hasn&rsquo;t painted before</p>
            <p className="text-sm text-fg-muted">
              Type it here and it goes on the order. It joins her list afterwards, so next time it
              is just a count.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_6rem]">
            <label className="block min-w-0">
              <span className="label">What she is painting</span>
              <input
                name="newPieceName"
                className="field"
                placeholder="Painted scented oil bottle"
                value={fresh.name}
                onChange={(e) => setFresh((f) => ({ ...f, name: e.target.value }))}
              />
            </label>
            <label className="block min-w-0">
              <span className="label">How many</span>
              <input
                name="newPieceQuantity"
                type="number"
                min={0}
                placeholder="0"
                className="field text-center tabular-nums"
                value={fresh.quantity}
                onChange={(e) => setFresh((f) => ({ ...f, quantity: e.target.value }))}
              />
            </label>
          </div>

          {fresh.name.trim() && freshQty === 0 ? (
            <p className="text-sm font-medium text-fg-muted">Put in how many, and the rest opens up.</p>
          ) : null}

          {freshCounts ? (
            <div className="space-y-3 rounded-xl bg-surface-2 p-3">
              <label className="block min-w-0">
                <span className="label">What is it?</span>
                <input
                  name="newPieceDetail"
                  className="field"
                  placeholder="Blue bottle with hibiscus, for Ann"
                  value={fresh.detail}
                  onChange={(e) => setFresh((f) => ({ ...f, detail: e.target.value }))}
                />
              </label>

              <label className="flex items-center gap-2 text-sm text-fg-muted">
                <input
                  type="checkbox"
                  name="newPieceSupplied"
                  checked={fresh.supplied}
                  onChange={(e) => setFresh((f) => ({ ...f, supplied: e.target.checked }))}
                  className="h-4 w-4 accent-brand"
                />
                The client is bringing their own
              </label>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <label className="block min-w-0">
                  <span className="label">Price each (TT$)</span>
                  <input
                    name="newPiecePrice"
                    inputMode="decimal"
                    className="field"
                    placeholder="250.00"
                    value={fresh.price}
                    onChange={(e) => setFresh((f) => ({ ...f, price: e.target.value }))}
                  />
                </label>

                <label className="block min-w-0">
                  <span className="label">Blank cost each (TT$)</span>
                  <input
                    name="newPieceMaterials"
                    inputMode="decimal"
                    className="field"
                    disabled={fresh.supplied}
                    placeholder={fresh.supplied ? "nothing to buy" : "0.00"}
                    value={fresh.supplied ? "" : fresh.materials}
                    onChange={(e) => setFresh((f) => ({ ...f, materials: e.target.value }))}
                  />
                </label>

                <div className="min-w-0 self-end">
                  <p className="label">Line</p>
                  <p className="text-lg font-bold tabular-nums text-fg">
                    {formatMoney(freshQty * freshPrice)}
                  </p>
                  <p
                    className={`text-xs font-medium ${
                      freshPrice - freshMaterials < 0 ? "text-danger" : "text-fg-muted"
                    }`}
                  >
                    {formatMoney(freshQty * (freshPrice - freshMaterials))} profit
                    {fresh.supplied ? " · their own blank" : ""}
                  </p>
                </div>
              </div>
            </div>
          ) : null}
        </div>

        <div className="mt-2 flex items-center justify-between border-t border-line pt-3">
          <span className="text-sm font-semibold text-fg-muted">Order total</span>
          <span className="text-xl font-bold tabular-nums text-fg">{formatMoney(total)}</span>
        </div>
      </section>

      <section className="card space-y-3 p-4">
        <h2 className="font-bold text-fg">Anything paid or handed over already?</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block min-w-0">
            <span className="label">Paid now (optional, TT$)</span>
            <input name="prepaidAmount" inputMode="decimal" className="field" placeholder="0.00" />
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
          <input name="notes" className="field" placeholder="Wants it for a birthday" />
        </label>
      </section>

      {state.error ? (
        <p role="alert" className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">
          {state.error}
        </p>
      ) : null}

      <div className="flex flex-wrap gap-3">
        <Submit lines={active.length + (freshCounts ? 1 : 0)} total={total} />
        <Link href="/art/orders" className="btn-secondary">
          Cancel
        </Link>
      </div>
    </form>
  );
}
