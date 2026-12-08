import Link from "next/link";

import { ScoreWithBand } from "@/components/leads/score-badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { LeadListItem } from "@/server/leads";

/** F2-AC7: today's call list, in the order given (the DAL builds it). */
export function CallList({ leads }: { leads: readonly LeadListItem[] }) {
  return (
    <Card role="region" aria-labelledby="call-list-heading">
      <CardHeader>
        <CardTitle>
          <h2 id="call-list-heading" className="text-lg font-semibold">
            Today&apos;s call list
          </h2>
        </CardTitle>
        <CardDescription>
          Open leads nobody has contacted today, highest score first.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {leads.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No one left to call today.
          </p>
        ) : (
          <ol className="flex list-inside list-decimal flex-col divide-y text-sm marker:text-muted-foreground">
            {leads.map((lead) => (
              <li key={lead.id} className="py-2">
                <span className="inline-flex w-[calc(100%-1.5rem)] items-center justify-between gap-4">
                  <Link
                    href={`/agent/leads/${lead.id}`}
                    className="rounded-sm font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    {lead.name}
                  </Link>
                  <ScoreWithBand score={lead.score} band={lead.band} />
                </span>
              </li>
            ))}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}
