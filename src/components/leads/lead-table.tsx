import Link from "next/link";

import { EmptyState } from "@/components/empty-state";
import { LIST_LINK } from "@/components/links";
import { LEAD_STATUS_LABELS } from "@/components/leads/labels";
import { LocalTime } from "@/components/leads/local-time";
import { BandBadge } from "@/components/leads/score-badge";
import type { LeadListItem } from "@/server/leads";

type LeadTableProps = {
  leads: readonly LeadListItem[];
  /** The broker sees every agent's leads, so the table names the agent. */
  showAgent: boolean;
  /** True when a status or search filter is on, for the empty state. */
  filtered: boolean;
};

const CELL = "px-4 py-3 align-top";
const HEADER = "px-4 py-2 text-left font-medium text-muted-foreground";

/** F2-AC2: the lead table, in the order given (the DAL sorts it by score). */
export function LeadTable({ leads, showAgent, filtered }: LeadTableProps) {
  if (leads.length === 0) {
    return filtered ? (
      <EmptyState
        title="No leads match these filters."
        action={{ href: "/agent/leads", label: "Clear filters" }}
      />
    ) : (
      <EmptyState
        title="No leads yet."
        description="New website inquiries will show up here."
      />
    );
  }
  return (
    <div className="overflow-x-auto rounded-xl ring-1 ring-foreground/10">
      <table className="w-full text-sm">
        <caption className="sr-only">
          {showAgent
            ? "All leads, highest score first"
            : "Your leads, highest score first"}
        </caption>
        <thead className="border-b bg-muted/50">
          <tr>
            <th scope="col" className={HEADER}>
              Name
            </th>
            <th scope="col" className={HEADER}>
              Status
            </th>
            <th scope="col" className={HEADER}>
              Score
            </th>
            <th scope="col" className={HEADER}>
              Band
            </th>
            <th scope="col" className={HEADER}>
              Last activity
            </th>
            {showAgent ? (
              <th scope="col" className={HEADER}>
                Agent
              </th>
            ) : null}
          </tr>
        </thead>
        <tbody className="divide-y">
          {leads.map((lead) => (
            <tr key={lead.id}>
              <td className={CELL}>
                <Link href={`/agent/leads/${lead.id}`} className={LIST_LINK}>
                  {lead.name}
                </Link>
                <div className="text-muted-foreground">{lead.email}</div>
              </td>
              <td className={CELL}>{LEAD_STATUS_LABELS[lead.status]}</td>
              <td className={`${CELL} font-semibold tabular-nums`}>
                {lead.score}
              </td>
              <td className={CELL}>
                <BandBadge band={lead.band} />
              </td>
              <td className={`${CELL} text-muted-foreground`}>
                {lead.lastActivityAt !== null ? (
                  <LocalTime date={lead.lastActivityAt} />
                ) : (
                  "No activity yet"
                )}
              </td>
              {showAgent ? <td className={CELL}>{lead.agentName}</td> : null}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
