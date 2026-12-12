import { formatTtd } from "@/lib/trackers";
import { parseSpecs, type Spec, sizedImage } from "@/lib/specs";

export type CardProduct = {
  id: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  specs: string | null;
  suggestedPriceTtd: number | null;
};

/** The few lines that fit on a card. More than this and nobody reads it. */
const LINES = 3;

function topSpecs(specs: Spec[]): Spec[] {
  return specs.filter((s) => s.label).slice(0, LINES);
}

/**
 * Cards to cut out and stand under the products on a table.
 *
 * Big name, bigger price, three lines of why. Someone walking past a table
 * reads a price and one reason; everything else on the full sheet is for the
 * person who has already stopped and picked the thing up.
 *
 * Two to a row so they come out about postcard size on A4, with a dashed
 * edge to cut along.
 */
export function PriceCards({ products }: { products: CardProduct[] }) {
  return (
    <section className="print-block grid grid-cols-1 gap-4 sm:grid-cols-2">
      {products.map((product) => {
        const specs = topSpecs(parseSpecs(product.specs));
        return (
          <article
            key={product.id}
            className="flex break-inside-avoid flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-line-strong bg-surface p-5 text-center"
          >
            {product.imageUrl ? (
              // The vendor's own photograph, from their CDN.
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={sizedImage(product.imageUrl, 420)!}
                alt={product.name}
                className="h-32 w-32 object-contain"
                loading="lazy"
              />
            ) : (
              <div className="flex h-32 w-32 items-center justify-center text-5xl">
                <span aria-hidden="true">📡</span>
              </div>
            )}

            <h2 className="text-xl font-bold tracking-tight text-fg">{product.name}</h2>

            {product.suggestedPriceTtd === null ? null : (
              <p className="text-4xl font-bold tabular-nums text-fg">
                {formatTtd(product.suggestedPriceTtd)}
              </p>
            )}

            {specs.length > 0 ? (
              <ul className="space-y-1 text-sm text-fg-muted">
                {specs.map((spec) => (
                  <li key={spec.label}>
                    <span className="font-semibold text-fg">{spec.value}</span>
                  </li>
                ))}
              </ul>
            ) : product.description ? (
              <p className="text-sm text-fg-muted">{product.description}</p>
            ) : null}
          </article>
        );
      })}
    </section>
  );
}
