import Link from "next/link";
import { signOut } from "@/auth";
import { ThemeToggle } from "./theme-toggle";
import { BottomNav, TopNav } from "./nav";
import { DemoBanner } from "./demo-banner";
import { BrandMark, BRAND_NAME } from "./brand";

export function AppShell({
  user,
  children,
}: {
  user: { name: string; demo?: boolean };
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-dvh">
      {user.demo ? <DemoBanner /> : null}
      <header className="sticky top-0 z-20 border-b border-line bg-surface/80 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-3">
          <Link href="/" className="flex shrink-0 items-center gap-2 font-bold text-fg">
            <BrandMark />
            <span className="sr-only">{BRAND_NAME}</span>
          </Link>

          <TopNav />

          <div className="ml-auto flex shrink-0 items-center gap-2 lg:ml-1">
            <ThemeToggle />
            <form
              action={async () => {
                "use server";
                await signOut({ redirectTo: "/login" });
              }}
            >
              <button
                type="submit"
                title={`Signed in as ${user.name}`}
                className="rounded-lg px-2.5 py-2 text-sm font-medium whitespace-nowrap text-fg-muted transition hover:bg-surface-2 hover:text-fg"
              >
                Sign out
              </button>
            </form>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6 pb-28 lg:pb-16">{children}</main>

      <BottomNav />
    </div>
  );
}
