import Link from "next/link";
import { getDb } from "@/lib/scope";
import { toDateInputValue } from "@/lib/money";
import { trackerRows } from "@/lib/tracker-queries";
import { TrackerOrderForm } from "./order-form";

export const dynamic = "force-dynamic";

export default async function NewTrackerOrderPage() {
  const db = await getDb();

  const [rows, people] = await Promise.all([
    trackerRows(),
    db.customer.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <Link href="/trackers/orders" className="text-sm font-medium text-fg-muted hover:text-fg">
          ← Tracker orders
        </Link>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-fg">New tracker order</h1>
      </div>

      <TrackerOrderForm
        people={people}
        defaultOrderedAt={toDateInputValue(new Date())}
        trackers={rows
          .filter((r) => r.active)
          .map((r) => ({
            id: r.id,
            name: r.name,
            markupPct: r.markupPct,
            priceTtd: r.priceTtd,
            inStock: r.inStock,
            unitCostTtd: r.lastUnitCostTtd,
          }))}
      />
    </div>
  );
}
