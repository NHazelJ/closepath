import { cn } from "cn";
import Link from "next/link";

const FOCUS_RING =
  "rounded-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50";

/** An inline link that is always underlined, such as an email or phone number. */
export const TEXT_LINK = cn(FOCUS_RING, "underline underline-offset-4");

/** A link in a list or table, such as a lead's name: underlined on hover only. */
export const LIST_LINK = cn(
  FOCUS_RING,
  "font-medium underline-offset-4 hover:underline",
);

/** The "Back to …" link at the top of a detail page. */
export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className={cn(TEXT_LINK, "self-start text-sm")}>
      {label}
    </Link>
  );
}
