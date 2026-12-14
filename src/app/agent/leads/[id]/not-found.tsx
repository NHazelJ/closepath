import Link from "next/link";

import { PageMessage } from "@/components/page-message";
import { buttonVariants } from "@/components/ui/button";

/** Shown for a missing lead and for another agent's lead alike, so ids reveal nothing (F2-AC1). */
export default function LeadNotFound() {
  return (
    <PageMessage
      title="Lead not found"
      description="This lead doesn't exist, or it isn't assigned to you."
    >
      <Link
        href="/agent/leads"
        className={buttonVariants({ variant: "outline" })}
      >
        Back to leads
      </Link>
    </PageMessage>
  );
}
