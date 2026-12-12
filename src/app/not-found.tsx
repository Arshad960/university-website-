import type { Metadata } from "next";
import { SearchX } from "lucide-react";
import { ButtonLink } from "@/components/ui/button-link";
import { Logo } from "@/components/ui/logo";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-4 text-center">
      <Logo className="mb-10" />
      <div className="flex size-16 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
        <SearchX className="size-8" aria-hidden />
      </div>
      <p className="mt-6 font-display text-6xl font-extrabold tracking-tight text-ink">
        404
      </p>
      <h1 className="mt-2 text-xl font-semibold text-ink">Page not found</h1>
      <p className="mt-2 max-w-sm text-sm text-ink-muted">
        The page you are looking for doesn&apos;t exist or may have been moved.
      </p>
      <ButtonLink href="/login" size="lg" className="mt-8">
        Go to sign in
      </ButtonLink>
    </main>
  );
}
