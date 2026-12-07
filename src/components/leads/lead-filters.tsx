import { LEAD_STATUS_LABELS } from "@/components/leads/labels";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { LeadSearch } from "@/lib/domain/lead-list";
import { LEAD_STATUSES } from "@/lib/domain/lead-scoring";

/** A native select styled like the shadcn Input (dev has no shadcn Select). */
const SELECT =
  "h-8 w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 text-base transition-colors outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm dark:bg-input/30";

/**
 * F2-AC2: status filter and name or email search. A plain GET form, so the filters live
 * in the URL and it works without JavaScript.
 */
export function LeadFilters({ search }: { search: LeadSearch }) {
  return (
    <Card>
      <CardContent>
        <form
          action="/agent/leads"
          method="get"
          aria-label="Lead filters"
          className="grid gap-4 sm:grid-cols-[12rem_1fr_auto] sm:items-end"
        >
          <div className="flex flex-col gap-2">
            <Label htmlFor="lead-filter-status">Status</Label>
            {/* "All statuses" is first, so the browser selects it when no status is set. */}
            <select
              id="lead-filter-status"
              name="status"
              defaultValue={search.status}
              className={SELECT}
            >
              <option value="">All statuses</option>
              {LEAD_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {LEAD_STATUS_LABELS[status]}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="lead-filter-q">Search name or email</Label>
            <Input
              id="lead-filter-q"
              name="q"
              type="search"
              maxLength={100}
              defaultValue={search.q ?? ""}
            />
          </div>
          <Button type="submit">Apply</Button>
        </form>
      </CardContent>
    </Card>
  );
}
