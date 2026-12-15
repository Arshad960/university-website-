"use client";

import { TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export default function StudentError({ reset }: { error: Error; reset: () => void }) {
  return (
    <Card className="mx-auto max-w-lg">
      <div className="flex flex-col items-center px-6 py-12 text-center">
        <div className="flex size-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
          <TriangleAlert className="size-7" aria-hidden />
        </div>
        <h1 className="mt-5 text-lg font-semibold text-ink">We couldn&apos;t load this page</h1>
        <p className="mt-2 text-sm text-ink-muted">
          Something went wrong while loading your data. Your information is safe.
          Please try again.
        </p>
        <Button className="mt-6" onClick={reset}>
          Try again
        </Button>
      </div>
    </Card>
  );
}
