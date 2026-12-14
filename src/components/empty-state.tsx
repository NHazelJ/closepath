import Link from "next/link";
import { useId } from "react";

import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

type EmptyStateProps = {
  title: string;
  description?: string;
  /** A way out, such as "Clear filters" (F1-AC4, F2-AC2). */
  action?: { href: string; label: string };
};

/** The empty state of a list or search: a dashed card with a title, a hint and an action. */
export function EmptyState({ title, description, action }: EmptyStateProps) {
  const headingId = useId();
  return (
    <Card
      role="region"
      aria-labelledby={headingId}
      className="items-start gap-3 border border-dashed border-border px-8 py-8 ring-0"
    >
      <h2 id={headingId} className="text-lg font-semibold">
        {title}
      </h2>
      {description !== undefined ? (
        <p className="text-sm text-muted-foreground">{description}</p>
      ) : null}
      {action !== undefined ? (
        <Link
          href={action.href}
          className={buttonVariants({ variant: "outline" })}
        >
          {action.label}
        </Link>
      ) : null}
    </Card>
  );
}
