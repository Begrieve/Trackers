/**
 * Money, in Trinidad and Tobago dollars.
 *
 * One currency across the whole business, so the three areas can be added
 * together honestly. The only US dollars anywhere are what a tracker supplier
 * invoices, and those have their own formatter and never meet these.
 */
export function formatMoney(cents: number): string {
  const amount = (cents / 100).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `TT$${amount}`;
}

/** Parses user input like "12", "12.50", "$1,250.00" into integer cents. */
export function parseMoney(input: string): number {
  const cleaned = input.replace(/[$,\s]/g, "");
  if (!/^-?\d*(\.\d{0,2})?$/.test(cleaned) || cleaned === "" || cleaned === "-") {
    throw new Error("Enter an amount like 12.50");
  }
  return Math.round(Number(cleaned) * 100);
}

export function formatDate(date: Date | string | null | undefined): string {
  if (!date) return "—";
  return new Date(date).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

/**
 * Reads a date box back. Anchored at midday so that shifting into UTC can
 * never move it to the day before or after, which a bare midnight would do
 * either side of the Atlantic.
 */
export function fromDateInputValue(value: string | null | undefined): Date | null {
  const raw = String(value ?? "").trim();
  if (!raw) return null;
  const date = new Date(`${raw}T12:00:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function toDateInputValue(date: Date | string | null | undefined): string {
  if (!date) return "";
  const d = new Date(date);
  const offset = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - offset).toISOString().slice(0, 10);
}
