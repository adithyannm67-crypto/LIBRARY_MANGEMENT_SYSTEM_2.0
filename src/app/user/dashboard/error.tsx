'use client';

export default function UserDashboardError({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <div className="min-h-[300px] flex items-center justify-center">
      <span className="text-destructive">Error loading dashboard</span>
      <Button variant="outline" onClick={reset}>
        Retry
      </Button>
    </div>
  );
}
