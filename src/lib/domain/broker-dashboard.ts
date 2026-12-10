/**
 * F4-AC2 broker dashboard: the team numbers. Pure: no database, no clock.
 * "This week" is Monday to Sunday in the brokerage time zone.
 */
import type { LeadStatus } from "@/lib/domain/lead-scoring";

/** Mirrors the Prisma `ShowingStatus` enum without importing Prisma. */
export type ShowingStatus =
  "REQUESTED" | "CONFIRMED" | "DECLINED" | "CANCELLED";

export type DashboardLead = {
  agentId: string;
  status: LeadStatus;
  createdAt: Date;
  /** The lead's first logged call, or null. Only a call counts as contact (F2-AC7). */
  firstContactAt: Date | null;
};

export type DashboardShowing = {
  agentId: string;
  startsAt: Date;
  status: ShowingStatus;
};

export type DashboardAgent = { id: string; name: string; active: boolean };

export type AgentRow = {
  agentId: string;
  name: string;
  active: boolean;
  /** Leads not Closed or Lost. */
  activeLeads: number;
  /** Whole percent of the agent's leads with a logged call; null with no leads. */
  contactedPercent: number | null;
  /** Requested or confirmed showings starting this week. */
  showingsThisWeek: number;
  /** Leads with status Closed. */
  closedDeals: number;
};

export type BrokerDashboard = {
  newLeadsThisWeek: number;
  leadsByStatus: Record<LeadStatus, number>;
  /** Median ms from a lead's creation to its first call; null when none was called. */
  medianFirstContactMs: number | null;
  /** One row per agent, by name. */
  agents: AgentRow[];
};

const LA_PARTS = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Los_Angeles",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  weekday: "short",
});

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function laParts(date: Date) {
  const parts = Object.fromEntries(
    LA_PARTS.formatToParts(date).map((part) => [part.type, part.value]),
  );
  return {
    key: `${parts.year}-${parts.month}-${parts.day}`,
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    weekday: WEEKDAYS.indexOf(parts.weekday ?? ""),
  };
}

const dayKey = (year: number, month: number, day: number) =>
  new Date(Date.UTC(year, month - 1, day)).toISOString().slice(0, 10);

/** True when `date` falls in now's Monday-to-Sunday week in Los Angeles. */
export function isInBrokerageWeek(date: Date, now: Date): boolean {
  const today = laParts(now);
  const monday = dayKey(today.year, today.month, today.day - today.weekday);
  const sunday = dayKey(today.year, today.month, today.day - today.weekday + 6);
  const key = laParts(date).key;
  return key >= monday && key <= sunday;
}

export function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[middle] ?? null;
  return ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2;
}

const CLOSED_OR_LOST: readonly LeadStatus[] = ["CLOSED", "LOST"];
const BOOKED: readonly ShowingStatus[] = ["REQUESTED", "CONFIRMED"];

export function buildBrokerDashboard(
  input: {
    leads: readonly DashboardLead[];
    showings: readonly DashboardShowing[];
    agents: readonly DashboardAgent[];
  },
  now: Date,
): BrokerDashboard {
  const leadsByStatus: Record<LeadStatus, number> = {
    NEW: 0,
    CONTACTED: 0,
    SHOWING: 0,
    UNDER_CONTRACT: 0,
    CLOSED: 0,
    LOST: 0,
  };
  for (const lead of input.leads) leadsByStatus[lead.status] += 1;

  const firstContactTimes = input.leads.flatMap((lead) =>
    lead.firstContactAt === null
      ? []
      : [Math.max(0, lead.firstContactAt.getTime() - lead.createdAt.getTime())],
  );

  const agents = [...input.agents]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((agent): AgentRow => {
      const leads = input.leads.filter((lead) => lead.agentId === agent.id);
      const contacted = leads.filter((lead) => lead.firstContactAt !== null);
      return {
        agentId: agent.id,
        name: agent.name,
        active: agent.active,
        activeLeads: leads.filter(
          (lead) => !CLOSED_OR_LOST.includes(lead.status),
        ).length,
        contactedPercent:
          leads.length === 0
            ? null
            : Math.round((contacted.length / leads.length) * 100),
        showingsThisWeek: input.showings.filter(
          (showing) =>
            showing.agentId === agent.id &&
            BOOKED.includes(showing.status) &&
            isInBrokerageWeek(showing.startsAt, now),
        ).length,
        closedDeals: leads.filter((lead) => lead.status === "CLOSED").length,
      };
    });

  return {
    newLeadsThisWeek: input.leads.filter((lead) =>
      isInBrokerageWeek(lead.createdAt, now),
    ).length,
    leadsByStatus,
    medianFirstContactMs: median(firstContactTimes),
    agents,
  };
}
