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

export const isInBrokerageWeek: (date: Date, now: Date) => boolean = () =>
  false;

export const median: (values: readonly number[]) => number | null = () => null;

export const buildBrokerDashboard: (
  input: {
    leads: readonly DashboardLead[];
    showings: readonly DashboardShowing[];
    agents: readonly DashboardAgent[];
  },
  now: Date,
) => BrokerDashboard = () => ({
  newLeadsThisWeek: 0,
  leadsByStatus: {
    NEW: 0,
    CONTACTED: 0,
    SHOWING: 0,
    UNDER_CONTRACT: 0,
    CLOSED: 0,
    LOST: 0,
  },
  medianFirstContactMs: null,
  agents: [],
});
