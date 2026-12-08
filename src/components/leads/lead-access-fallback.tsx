import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";

import { buttonVariants } from "@/components/ui/button";
import { signInUrlFor } from "@/lib/auth-rules";
import { ForbiddenError, UnauthenticatedError } from "@/server/auth";

/**
 * What a lead page shows when the DAL refuses the request (F2-AC1): sign-in for a
 * signed-out visitor, a "no access" message for the wrong role. Anything else is rethrown
 * to the error boundary. The proxy usually redirects signed-out visitors first.
 */
export function leadAccessFallback(
  error: unknown,
  returnTo: string,
): ReactNode {
  if (error instanceof UnauthenticatedError) redirect(signInUrlFor(returnTo));
  if (error instanceof ForbiddenError) return <NoLeadAccess />;
  throw error;
}

function NoLeadAccess() {
  return (
    <section
      aria-labelledby="no-access-heading"
      className="flex flex-col items-start gap-3"
    >
      <h2 id="no-access-heading" className="text-xl font-semibold">
        You don&apos;t have access to leads
      </h2>
      <p className="text-muted-foreground">
        Leads are for the brokerage&apos;s agents and broker.
      </p>
      <Link href="/listings" className={buttonVariants({ variant: "outline" })}>
        Search homes
      </Link>
    </section>
  );
}
