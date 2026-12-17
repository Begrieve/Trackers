import Link from "next/link";
import { getDb } from "@/lib/scope";
import { EmptyState, SectionHeading, StatCard } from "@/components/ui";
import { formatMoney } from "@/lib/money";
import { artOrders, artTotals } from "@/lib/art";
import { AddPiece, EditPiece } from "./piece-forms";

export const dynamic = "force-dynamic";

export default async function ArtPage() {
  const db = await getDb();
  const [pieces, orders] = await Promise.all([
    db.artPiece.findMany({
      orderBy: [{ active: "desc" }, { name: "asc" }],
      include: { items: { select: { id: true } } },
    }),
    artOrders(),
  ]);

  const totals = artTotals(orders);
  const open = orders.filter((o) => o.status === "PENDING").length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-fg">
            <span aria-hidden="true">🎨</span> Art
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-fg-muted">
            Painted to order, so nothing here is stock and nothing has a fixed price. Each piece
            is priced on the day, and when the client brings their own bottle or bag there is no
            material to pay for at all.
          </p>
        </div>
        <AddPiece />
      </div>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Profit earned"
          value={formatMoney(totals.earned)}
          hint="Handed over and paid for"
          tone={totals.earned >= 0 ? "emerald" : "rose"}
        />
        <StatCard
          label="Profit pending"
          value={formatMoney(totals.pending)}
          hint="Not finished, or not paid"
          tone="violet"
        />
        <StatCard
          label="Owed to her"
          value={formatMoney(totals.owed)}
          hint="Handed over, not paid in full"
          tone={totals.owed > 0 ? "rose" : "neutral"}
        />
        <StatCard
          label="Paid up front"
          value={formatMoney(totals.prepaid)}
          hint="Taken on pieces still to come"
          tone="amber"
        />
      </section>

      <section>
        <Link href="/art/orders" className="card block p-4 transition hover:bg-surface-2">
          <p className="font-bold text-fg">
            <span aria-hidden="true">🧾</span> Commissions
          </p>
          <p className="mt-0.5 text-sm text-fg-muted">
            {orders.length === 0
              ? "Nobody has commissioned anything yet."
              : `${orders.length} ${orders.length === 1 ? "order" : "orders"}${open > 0 ? `, ${open} still to finish` : ""}`}
          </p>
        </Link>
      </section>

      <section>
        <SectionHeading
          title="What she makes"
          subtitle="The usual price is a starting point — each piece is settled on the day"
        />
        {pieces.length === 0 ? (
          <EmptyState>
            Nothing listed yet. Add a painted bottle, a bag, a stone — whatever she takes orders
            for.
          </EmptyState>
        ) : (
          <div className="card divide-y divide-line">
            {pieces.map((piece) => (
              <div key={piece.id} className={`p-4 ${piece.active ? "" : "opacity-60"}`}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-fg">
                      {piece.name}
                      {piece.active ? null : (
                        <span className="ml-2 text-xs font-medium text-fg-subtle">
                          not offered
                        </span>
                      )}
                    </p>
                    <p className="mt-0.5 text-sm text-fg-muted">
                      {piece.description ? `${piece.description} · ` : ""}
                      {piece.items.length} {piece.items.length === 1 ? "made" : "made"}
                      {piece.usualMaterialsTtd === null || piece.usualMaterialsTtd === 0
                        ? ""
                        : ` · blank costs ${formatMoney(piece.usualMaterialsTtd)}`}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-start gap-3">
                    <div className="text-right">
                      {piece.usualPriceTtd === null ? (
                        <p className="text-sm text-fg-subtle">priced per piece</p>
                      ) : (
                        <>
                          <p className="font-bold tabular-nums text-fg">
                            {formatMoney(piece.usualPriceTtd)}
                          </p>
                          <p className="text-xs text-fg-muted">usually</p>
                        </>
                      )}
                    </div>
                    <EditPiece
                      piece={{
                        id: piece.id,
                        name: piece.name,
                        description: piece.description,
                        active: piece.active,
                        usualPriceTtd: piece.usualPriceTtd,
                        usualMaterialsTtd: piece.usualMaterialsTtd,
                      }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
