import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { leadAccessFallback } from "@/components/leads/lead-access-fallback";
import { LeadActionsPanel } from "@/components/leads/lead-actions-panel";
import { LeadDetailSkeleton } from "@/components/leads/lead-skeletons";
import { LeadSummary } from "@/components/leads/lead-summary";
import { LeadTimeline } from "@/components/leads/lead-timeline";
import { ReassignPanel } from "@/components/leads/reassign-panel";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { type AgentOption, getReassignTargets } from "@/server/broker";
import { type LeadDetail, getLeadDetail } from "@/server/leads";

export const metadata: Metadata = {
  title: "Lead | ClosePath",
};

/** F2-AC3 and F2-AC4: one lead, its timeline, and the note, call and status forms. */
export default function LeadPage({ params }: PageProps<"/agent/leads/[id]">) {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-6 py-10">
      <Link
        href="/agent/leads"
        className="self-start rounded-sm text-sm underline outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        Back to leads
      </Link>
      {/* Per-user data, read behind Suspense and never cached (ADR-11). */}
      <Suspense fallback={<LeadDetailSkeleton />}>
        <LeadContent params={params} />
      </Suspense>
    </main>
  );
}

async function LeadContent({
  params,
}: Pick<PageProps<"/agent/leads/[id]">, "params">) {
  const { id } = await params;
  let lead: LeadDetail | null;
  let reassignTargets: AgentOption[] | null;
  try {
    [lead, reassignTargets] = await Promise.all([
      getLeadDetail(id),
      // F4-AC6: only the broker gets the agents; null for everyone else.
      getReassignTargets(),
    ]);
  } catch (error) {
    return leadAccessFallback(error, `/agent/leads/${id}`);
  }
  // Missing, or another agent's lead: both look the same (F2-AC1).
  if (lead === null) notFound();

  return (
    <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
      <div className="flex flex-col gap-6">
        <LeadSummary lead={lead} />
        <Card role="region" aria-labelledby="timeline-heading">
          <CardHeader>
            <CardTitle>
              <h2 id="timeline-heading" className="text-lg font-semibold">
                Timeline
              </h2>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <LeadTimeline entries={lead.timeline} />
          </CardContent>
        </Card>
      </div>
      <Card
        role="region"
        aria-labelledby="actions-heading"
        className="self-start"
      >
        <CardHeader>
          <CardTitle>
            <h2 id="actions-heading" className="text-lg font-semibold">
              Work this lead
            </h2>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <LeadActionsPanel leadId={lead.id} status={lead.status} />
          {reassignTargets !== null ? (
            <div className="mt-6 border-t pt-6">
              <ReassignPanel leadId={lead.id} agents={reassignTargets} />
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
