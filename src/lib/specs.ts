/**
 * Product specifications, typed as plain lines.
 *
 * A fixed set of columns would be wrong within a month — one device has a
 * replaceable battery, the next is rechargeable, the one after has a speaker
 * — so a spec is just `Label: value`, one per line, and the comparison table
 * is built from whatever labels turn up. Nothing to migrate when a new kind
 * of device arrives with an attribute nobody thought of.
 */

export type Spec = { label: string; value: string };

/**
 * Reads the box. Blank lines are skipped, and a line with no colon is kept
 * as a bare feature with no label rather than thrown away — people write
 * "Waterproof" as often as "Water resistance: IPX6".
 */
export function parseSpecs(text: string | null | undefined): Spec[] {
  if (!text) return [];
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const at = line.indexOf(":");
      if (at === -1) return { label: "", value: line };
      return { label: line.slice(0, at).trim(), value: line.slice(at + 1).trim() };
    })
    .filter((spec) => spec.label !== "" || spec.value !== "");
}

/** Back into the box, so editing round-trips exactly. */
export function formatSpecs(specs: Spec[]): string {
  return specs.map((s) => (s.label ? `${s.label}: ${s.value}` : s.value)).join("\n");
}

export type ComparisonRow = {
  label: string;
  /** One cell per product, in the order the products were given. Null where
   *  that product says nothing about this attribute. */
  cells: (string | null)[];
};

/**
 * A comparison table across several products.
 *
 * Rows are the labels that appear anywhere, in the order they are first met,
 * so the first product's own ordering leads and later products add their
 * extras underneath. A product silent on a row gets null rather than a blank
 * that might read as "none" — on a spec sheet those are different claims.
 *
 * Unlabelled lines are left out: they are features, not comparable
 * attributes, and a column of ticks against "Waterproof" would be inventing
 * a claim the other products never made.
 */
export function compare(products: { specs: Spec[] }[]): ComparisonRow[] {
  const labels: string[] = [];
  for (const product of products) {
    for (const spec of product.specs) {
      if (spec.label && !labels.includes(spec.label)) labels.push(spec.label);
    }
  }

  return labels.map((label) => ({
    label,
    cells: products.map((product) => {
      const hit = product.specs.find((s) => s.label === label);
      return hit ? hit.value : null;
    }),
  }));
}

/** The lines with no label: plain features, for a bullet list. */
export function bulletsOf(specs: Spec[]): string[] {
  return specs.filter((s) => !s.label).map((s) => s.value);
}

/**
 * Ask an image host for the size actually needed.
 *
 * A product photo off a Shopify CDN is 3000px square, which is a 7 MB PDF
 * and a slow page for something printed two inches wide. Shopify resizes on
 * request, so the width is asked for rather than downloaded and thrown away.
 * Anything else is left exactly as given.
 */
export function sizedImage(url: string | null | undefined, width: number): string | null {
  if (!url) return null;

  // Parsed rather than matched: a host has to be the host, not a substring
  // somewhere in the address, or notcdn.shopify.com.example gets a query
  // string it never asked for.
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return url;
  }
  if (parsed.hostname !== "cdn.shopify.com") return url;
  if (parsed.searchParams.has("width")) return url;

  parsed.searchParams.set("width", String(Math.round(width)));
  return parsed.toString();
}
