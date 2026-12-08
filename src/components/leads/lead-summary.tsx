import Link from "next/link";
import type { ReactNode } from "react";

import { LEAD_STATUS_LABELS } from "@/components/leads/labels";
import { LocalTime } from "@/components/leads/local-time";
import { ScoreWithBand } from "@/components/leads/score-badge";
import { Card, CardContent } from "@/components/ui/card";
import type { LeadDetail } from "@/server/leads";

const LINK =
  "rounded-sm underline underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50";

/** F2-AC3: the top of the lead page: who the lead is, how to reach them, and where they stand. */
export function LeadSummary({ lead }: { lead: LeadDetail }) {
  return (
    <Card>
      <CardContent className="flex flex-col gap-4">
        <h1 className="text-2xl font-semibold tracking-tight">{lead.name}</h1>
        <dl className="grid gap-x-8 gap-y-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
          <Detail term="Email">
            <a href={`mailto:${lead.email}`} className={LINK}>
              {lead.email}
            </a>
          </Detail>
          <Detail term="Phone">
            {lead.phone !== null ? (
              <a href={`tel:${lead.phone}`} className={LINK}>
                {lead.phone}
              </a>
            ) : (
              <span className="text-muted-foreground">No phone</span>
            )}
          </Detail>
          <Detail term="Status">{LEAD_STATUS_LABELS[lead.status]}</Detail>
          <Detail term="Score">
            <ScoreWithBand score={lead.score} band={lead.band} />
          </Detail>
          <Detail term="Agent">{lead.agentName}</Detail>
          <Detail term="Last contacted">
            {lead.lastContactedAt !== null ? (
              <LocalTime date={lead.lastContactedAt} />
            ) : (
              <span className="text-muted-foreground">Not contacted yet</span>
            )}
          </Detail>
          {lead.listing !== null ? (
            <Detail term="Asked about">
              <Link href={`/listings/${lead.listing.id}`} className={LINK}>
                {lead.listing.address}
              </Link>
              <span className="text-muted-foreground">{`, ${lead.listing.city}`}</span>
            </Detail>
          ) : null}
        </dl>
      </CardContent>
    </Card>
  );
}

function Detail({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-muted-foreground">{term}</dt>
      <dd>{children}</dd>
    </div>
  );
}
