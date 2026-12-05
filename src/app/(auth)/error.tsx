"use client";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

/** #11 error boundary for sign-in and sign-up. Never shows the error itself (A10). */
export default function AuthError({
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <Card className="w-full max-w-sm" role="alert">
        <CardHeader>
          <CardTitle>
            <h1 className="text-xl font-semibold">Something went wrong</h1>
          </CardTitle>
          <CardDescription>
            We couldn&apos;t load this page. Please try again.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button type="button" onClick={() => retry()}>
            Try again
          </Button>
        </CardContent>
      </Card>
    </main>
  );
}
