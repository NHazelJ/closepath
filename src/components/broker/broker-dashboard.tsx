import type { ReactNode } from "react";

import { LEAD_STATUS_LABELS } from "@/components/leads/labels";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { BrokerDashboard } from "@/lib/domain/broker-dashboard";
import { LEAD_STATUSES } from "@/lib/domain/lead-scoring";
import { formatDuration } from "@/lib/utils/format";

const CELL = "px-4 py-3";
const HEADER = "px-4 py-2 text-left font-medium text-muted-foreground";

/** F4-AC2: the broker's team view. A pure view; the page reads the numbers. */
export function BrokerDashboardView({
  dashboard,
}: {
  dashboard: BrokerDashboard;
}) {
  return (
    <div className="flex flex-col gap-6">
      <dl className="grid gap-4 sm:grid-cols-2">
        <Stat term="New leads this week">{dashboard.newLeadsThisWeek}</Stat>
        <Stat term="Median time to first contact">
          {dashboard.medianFirstContactMs === null
            ? "No calls yet"
            : formatDuration(dashboard.medianFirstContactMs)}
        </Stat>
      </dl>

      <Card role="region" aria-labelledby="by-status-heading">
        <CardHeader>
          <CardTitle>
            <h2 id="by-status-heading" className="text-lg font-semibold">
              Leads by status
            </h2>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {LEAD_STATUSES.map((status) => (
              <div key={status}>
                <dt className="text-sm text-muted-foreground">
                  {LEAD_STATUS_LABELS[status]}
                </dt>
                <dd className="text-2xl font-semibold">
                  {dashboard.leadsByStatus[status]}
                </dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>

      <section aria-labelledby="team-heading" className="flex flex-col gap-4">
        <h2 id="team-heading" className="text-lg font-semibold">
          Team
        </h2>
        {dashboard.agents.length === 0 ? (
          <p className="text-sm text-muted-foreground">No agents yet.</p>
        ) : (
          <div className="overflow-x-auto rounded-xl ring-1 ring-foreground/10">
            <table className="w-full text-sm">
              <caption className="sr-only">Each agent&apos;s numbers</caption>
              <thead className="border-b bg-muted/50">
                <tr>
                  <th scope="col" className={HEADER}>
                    Agent
                  </th>
                  <th scope="col" className={HEADER}>
                    Active leads
                  </th>
                  <th scope="col" className={HEADER}>
                    % contacted
                  </th>
                  <th scope="col" className={HEADER}>
                    Showings this week
                  </th>
                  <th scope="col" className={HEADER}>
                    Closed deals
                  </th>
                </tr>
              </thead>
              <tbody>
                {dashboard.agents.map((agent) => (
                  <tr key={agent.agentId} className="border-b last:border-0">
                    <th scope="row" className={`${CELL} text-left font-medium`}>
                      {agent.name}
                      {agent.active ? null : (
                        <span className="ml-2 font-normal text-muted-foreground">
                          (inactive)
                        </span>
                      )}
                    </th>
                    <td className={CELL}>{agent.activeLeads}</td>
                    <td className={CELL}>
                      {agent.contactedPercent === null
                        ? "—"
                        : `${agent.contactedPercent}%`}
                    </td>
                    <td className={CELL}>{agent.showingsThisWeek}</td>
                    <td className={CELL}>{agent.closedDeals}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function Stat({ term, children }: { term: string; children: ReactNode }) {
  return (
    <Card>
      <CardContent>
        <dt className="text-sm text-muted-foreground">{term}</dt>
        <dd className="text-3xl font-semibold">{children}</dd>
      </CardContent>
    </Card>
  );
}

/** Loading state for /broker. */
export function BrokerDashboardSkeleton() {
  return (
    <div role="status" aria-live="polite" className="flex flex-col gap-6">
      <span className="sr-only">Loading dashboard…</span>
      <div aria-hidden className="h-28 animate-pulse rounded-xl bg-muted" />
      <div aria-hidden className="h-32 animate-pulse rounded-xl bg-muted" />
      <div aria-hidden className="h-64 animate-pulse rounded-xl bg-muted" />
    </div>
  );
}
