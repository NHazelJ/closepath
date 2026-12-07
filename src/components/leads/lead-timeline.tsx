import { formatStatusChange } from "@/components/leads/labels";
import { LocalTime } from "@/components/leads/local-time";
import { activityLabel } from "@/lib/domain/lead-timeline";
import type { TimelineEntry } from "@/server/leads";

/**
 * F2-AC3: the lead's timeline, in the order given (the DAL sorts it newest first).
 * Entry text is plain text; React escapes it, so nothing in it runs as markup.
 */
export function LeadTimeline({
  entries,
}: {
  entries: readonly TimelineEntry[];
}) {
  if (entries.length === 0) {
    return <p className="text-sm text-muted-foreground">No activity yet.</p>;
  }
  return (
    <ol className="flex flex-col gap-5 border-l border-border pl-5">
      {entries.map((entry) => (
        <li key={entry.id} className="relative">
          <span
            aria-hidden
            className="absolute top-1.5 -left-[25px] size-2.5 rounded-full bg-foreground/30 ring-4 ring-background"
          />
          <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
            <span className="font-medium">{activityLabel(entry.type)}</span>
            {entry.authorName !== null ? (
              <span className="text-muted-foreground">{`by ${entry.authorName}`}</span>
            ) : null}
            <span className="text-xs text-muted-foreground">
              <LocalTime date={entry.createdAt} />
            </span>
          </p>
          {entry.body !== null && entry.body !== "" ? (
            <p className="mt-1 text-sm whitespace-pre-wrap text-foreground/80">
              {entry.type === "STATUS_CHANGE"
                ? formatStatusChange(entry.body)
                : entry.body}
            </p>
          ) : null}
        </li>
      ))}
    </ol>
  );
}
