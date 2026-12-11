import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";

import { buttonVariants } from "@/components/ui/button";
import { signInUrlFor } from "@/lib/auth-rules";
import { ForbiddenError, UnauthenticatedError } from "@/server/auth";

/**
 * What a /broker page shows when the DAL refuses the request (F4-AC1): sign-in for a
 * signed-out visitor, "Forbidden" for anyone but the broker. Anything else is rethrown
 * to the error boundary.
 */
export function brokerAccessFallback(
  error: unknown,
  returnTo: string,
  explanation: string,
): ReactNode {
  if (error instanceof UnauthenticatedError) redirect(signInUrlFor(returnTo));
  if (error instanceof ForbiddenError) {
    return <Forbidden explanation={explanation} />;
  }
  throw error;
}

function Forbidden({ explanation }: { explanation: string }) {
  return (
    <section
      aria-labelledby="forbidden-heading"
      className="flex flex-col items-start gap-3"
    >
      <h2 id="forbidden-heading" className="text-xl font-semibold">
        Forbidden
      </h2>
      <p className="text-muted-foreground">{explanation}</p>
      <Link href="/" className={buttonVariants({ variant: "outline" })}>
        Go home
      </Link>
    </section>
  );
}
