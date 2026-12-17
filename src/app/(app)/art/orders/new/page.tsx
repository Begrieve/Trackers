import Link from "next/link";
import { getDb } from "@/lib/scope";
import { toDateInputValue } from "@/lib/money";
import { ArtOrderForm } from "./order-form";

export const dynamic = "force-dynamic";

export default async function NewArtOrderPage() {
  const db = await getDb();
  const [pieces, people] = await Promise.all([
    db.artPiece.findMany({
      where: { active: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true, usualPriceTtd: true, usualMaterialsTtd: true },
    }),
    db.customer.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <Link href="/art/orders" className="text-sm font-medium text-fg-muted hover:text-fg">
          ← Commissions
        </Link>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-fg">New commission</h1>
      </div>

      <ArtOrderForm
        pieces={pieces}
        people={people}
        defaultOrderedAt={toDateInputValue(new Date())}
      />
    </div>
  );
}
