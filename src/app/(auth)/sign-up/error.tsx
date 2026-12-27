"use client";

import Button from "@/components/ui/Button";

export default function SignUpError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      <h1 className="text-xl font-semibold tracking-tight">Could not create account</h1>
      <p className="text-sm text-muted-foreground" role="alert">
        {error.message || "Something went wrong. Please try again."}
      </p>
      <Button type="button" variant="primary" onClick={reset}>
        Try again
      </Button>
    </div>
  );
}
