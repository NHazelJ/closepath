import { Card, CardContent, CardHeader } from "@/components/ui/card";

/** #11 placeholder shown while an auth page reads its search params and the session. */
export function AuthFormSkeleton() {
  return (
    <Card className="w-full max-w-sm" aria-busy="true">
      <CardHeader>
        <p className="sr-only" role="status">
          Loading…
        </p>
        <div className="h-6 w-32 animate-pulse rounded bg-muted" />
        <div className="h-4 w-56 animate-pulse rounded bg-muted" />
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="h-14 animate-pulse rounded bg-muted" />
        <div className="h-14 animate-pulse rounded bg-muted" />
        <div className="h-9 animate-pulse rounded bg-muted" />
      </CardContent>
    </Card>
  );
}
