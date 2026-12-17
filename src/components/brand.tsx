export const BRAND_NAME = "Pyle & Co";
export const BRAND_TAGLINE = "Kimchi, trackers and art";

/**
 * Three lobes making one shape.
 *
 * The old mark was a cabbage, which stopped being the business two areas
 * ago. This says what it is now — three things that are one thing — without
 * favouring any of them. They overlap enough to read as a single mark and
 * stand apart enough that you can still count three at the size of a
 * browser tab, which a prettier mark of three leaves did not: at 36px they
 * merged into a blob.
 */
export function BrandMark({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand to-brand-hover shadow-sm ${className}`}
    >
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        className="h-[62%] w-[62%] text-white"
        fill="currentColor"
      >
        {/* One lobe, turned three ways. They overlap just enough to be one
            shape and stay far enough apart to still count as three. */}
        {[0, 120, 240].map((turn) => (
          <circle key={turn} cx="12" cy="7.3" r="4.15" transform={`rotate(${turn} 12 12)`} />
        ))}
      </svg>
    </span>
  );
}
