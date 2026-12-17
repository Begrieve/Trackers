"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/**
 * One tab an area of the business, plus the two things all three share.
 *
 * Kimchi used to have four tabs of its own — orders, the run, batches, jars.
 * Three areas could not fit that way: nine tabs on a phone leaves forty
 * pixels each and the labels clip. Those four now sit at the top of the
 * Kimchi page, one tap further in, which is the right trade for a tab bar
 * that reads.
 */
export const NAV = [
  { href: "/", label: "Dashboard", short: "Home", icon: "🏠" },
  { href: "/kimchi", label: "Kimchi", short: "Kimchi", icon: "🥬" },
  { href: "/trackers", label: "Trackers", short: "GPS", icon: "📡" },
  { href: "/art", label: "Art", short: "Art", icon: "🎨" },
  { href: "/customers", label: "People", short: "People", icon: "🧑‍🤝‍🧑" },
  { href: "/reports", label: "Reports", short: "Reports", icon: "📊" },
];

/** The dashboard only matches exactly; every other tab matches its section. */
function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

export function TopNav() {
  const pathname = usePathname();

  return (
    <nav className="ml-auto hidden items-center gap-0.5 lg:flex xl:gap-1">
      {NAV.map((item) => {
        const active = isActive(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`flex items-center gap-1.5 rounded-lg px-2 py-2 text-sm font-semibold whitespace-nowrap transition xl:px-2.5 ${
              active
                ? "bg-brand/12 text-brand"
                : "text-fg-muted hover:bg-surface-2 hover:text-fg"
            }`}
          >
            <span
              aria-hidden
              className={`text-base leading-none transition ${active ? "" : "grayscale-[35%] opacity-80"}`}
            >
              {item.icon}
            </span>
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface/95 backdrop-blur lg:hidden">
      <div className="flex">
        {NAV.map((item) => {
          const active = isActive(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`relative flex flex-1 flex-col items-center gap-0.5 py-2.5 text-[11px] font-semibold transition ${
                active ? "text-brand" : "text-fg-muted active:bg-surface-2"
              }`}
            >
              {active ? (
                <span
                  aria-hidden
                  className="absolute inset-x-3 top-0 h-0.5 rounded-full bg-brand"
                />
              ) : null}
              <span
                aria-hidden
                className={`text-base leading-none transition ${active ? "scale-110" : "grayscale-[35%] opacity-80"}`}
              >
                {item.icon}
              </span>
              {item.short}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
