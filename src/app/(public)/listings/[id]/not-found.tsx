import Link from "next/link";

import { PageMessage } from "@/components/page-message";
import { buttonVariants } from "@/components/ui/button";

export default function ListingNotFound() {
  return (
    <PageMessage
      title="Home not found"
      description="This listing doesn't exist or was removed."
    >
      <Link href="/listings" className={buttonVariants({ variant: "outline" })}>
        Search homes
      </Link>
    </PageMessage>
  );
}
