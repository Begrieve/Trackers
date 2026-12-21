import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { getDb } from "@/lib/scope";
import { getOrders } from "@/lib/queries";
import { buildReport, parseRange } from "@/lib/reports";
import { toDateInputValue } from "@/lib/money";

/** Wraps a field so commas, quotes, and newlines survive a spreadsheet import. */
function cell(value: string | number) {
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

const money = (cents: number) => (cents / 100).toFixed(2);

export async function GET(request: Request) {
  const db = await getDb();
  const session = await auth();
  if (!session?.user?.id) return new NextResponse("Unauthorized", { status: 401 });

  const url = new URL(request.url);
  const range = parseRange(
    url.searchParams.get("from") ?? undefined,
    url.searchParams.get("to") ?? undefined,
    "this-month",
  );

  const [orders, batches] = await Promise.all([
    getOrders(),
    db.batch.findMany({
      select: {
        madeOn: true,
        yields: { select: { varietyId: true, weightOz: true } },
        costs: { select: { amount: true } },
        allocations: { select: { varietyId: true, quantity: true, jarWeightOz: true, wentOutOn: true } },
      },
    }),
  ]);

  const report = buildReport(orders, batches, range);
  const from = toDateInputValue(range.from);
  const to = toDateInputValue(range.to);

  const rows: (string | number)[][] = [
    ["Pyle & Co — kimchi report"],
    ["From", from],
    ["To", to],
    [],
    ["Summary"],
    ["Orders", report.orderCount],
    ["Jars ordered", report.jars],
    ["Billed", money(report.billed)],
    ["Taken off (damage, discounts)", money(report.reductions)],
    ["Collected", money(report.collected)],
    ["Still owed", money(report.outstanding)],
    ["Weight made (lb)", (report.weightMade / 16).toFixed(2)],
    ["Batches", report.batchCount],
    ["Batch spend", money(report.batchSpend)],
    ["Cost of jars sold", money(report.cogs)],
    ["Gross profit", money(report.profit)],
    ["Margin %", report.marginPct === null ? "" : report.marginPct],
    ["Jars sold with no recorded cost", report.uncostedJars],
    ["Jars set aside (kept, given away, lost)", report.setAsideJars],
    ["Cost of jars set aside", money(report.setAsideCost)],
    [],
    ["By product", "Jars", "Value", "Cost", "Profit"],
    ...report.products.map((p) => [p.name, p.quantity, money(p.revenue), money(p.cost), money(p.profit)]),
    [],
    ["By person", "Orders", "Jars", "Billed", "Paid", "Owed"],
    ...report.people.map((p) => [p.name, p.orders, p.jars, money(p.billed), money(p.paid), money(p.owed)]),
    [],
    ["Payment method", "Payments", "Amount"],
    ...report.methods.map((m) => [m.label, m.count, money(m.amount)]),
  ];

  const csv = rows.map((row) => row.map(cell).join(",")).join("\n");

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="kimchi-report-${from}-to-${to}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
