import { LoginForm } from "./login-form";
import { BrandMark, BRAND_NAME, BRAND_TAGLINE } from "@/components/brand";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;

  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <BrandMark className="mx-auto mb-4 h-16 w-16 rounded-2xl shadow-lg" />
          <h1 className="text-2xl font-bold tracking-tight text-fg">{BRAND_NAME}</h1>
          <p className="mt-1 text-sm text-fg-muted">{BRAND_TAGLINE}</p>
        </div>

        <div className="card p-6">
          <LoginForm next={next} />
        </div>

        <p className="mt-6 text-center text-xs text-fg-subtle">
          Private tracker. Accounts are created by the site owner.
        </p>
      </div>
    </main>
  );
}
