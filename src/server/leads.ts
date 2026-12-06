import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import { buildCallList } from "@/lib/domain/call-list";
import { canAccessLead, type LeadViewer } from "@/lib/domain/lead-access";
import { filterLeads, type LeadSearch } from "@/lib/domain/lead-list";
import { toScoreInput } from "@/lib/domain/lead-score-input";
import {
  type LeadStatus,
  type ScoreBand,
  scoreBand,
  scoreLead,
} from "@/lib/domain/lead-scoring";
import { type ActivityType, sortTimeline } from "@/lib/domain/lead-timeline";
import { type CurrentUser, logSecurityEvent, requireRole } from "@/server/auth";
import { db } from "@/server/db";

/**
 * F2 lead CRM reads (ADR-4). Every function checks the role first, then ownership with
 * canAccessLead (F2-AC1). Scores are computed on read with the current time (F2-AC5).
 * User-specific, so never cached (ADR-11).
 */

// ---------------------------------------------------------------------------
// Access
// ---------------------------------------------------------------------------

export type LeadViewerContext = { user: CurrentUser; viewer: LeadViewer };

/** The signed-in agent or broker, with their agent profile id. Throws for anyone else. */
export async function currentLeadViewer(): Promise<LeadViewerContext> {
  const user = await requireRole("AGENT", "BROKER");
  const profile =
    user.role === "AGENT"
      ? await db.agentProfile.findUnique({
          where: { userId: user.id },
          select: { id: true },
        })
      : null;
  return {
    user,
    viewer: { role: user.role, agentProfileId: profile?.id ?? null },
  };
}

function logLeadDenied({ user }: LeadViewerContext, leadId: string): void {
  logSecurityEvent({
    type: "auth.access_denied",
    userId: user.id,
    role: user.role,
    resource: `lead:${leadId}`,
    reason: "not_assigned",
  });
}

/**
 * The lead if the viewer may change it, else null. Someone else's lead looks the same as
 * a missing one, so a guessed id reveals nothing; the denial is logged (A09).
 */
export async function findAccessibleLead(
  context: LeadViewerContext,
  leadId: string,
): Promise<{ id: string; status: LeadStatus; agentId: string } | null> {
  const lead = await db.lead.findUnique({
    where: { id: leadId },
    select: { id: true, status: true, agentId: true },
  });
  if (lead === null) return null;
  if (!canAccessLead(context.viewer, lead)) {
    logLeadDenied(context, leadId);
    return null;
  }
  return lead;
}

// ---------------------------------------------------------------------------
// Scoring fields
// ---------------------------------------------------------------------------

/** What scoring and "last activity" need from a lead and its buyer account. */
const SCORED_LEAD_SELECT = {
  status: true,
  phone: true,
  activities: { select: { type: true, createdAt: true } },
  buyer: {
    select: {
      savedListings: { select: { savedAt: true } },
      showings: { select: { createdAt: true, status: true } },
    },
  },
} satisfies Prisma.LeadSelect;

type ScoredLeadRow = Prisma.LeadGetPayload<{
  select: typeof SCORED_LEAD_SELECT;
}>;

function scoreOf(row: ScoredLeadRow, now: Date) {
  const score = scoreLead(toScoreInput(row), now);
  return { score, band: scoreBand(score) };
}

function lastActivityAt(row: ScoredLeadRow): Date | null {
  const times = row.activities.map((activity) => activity.createdAt.getTime());
  return times.length === 0 ? null : new Date(Math.max(...times));
}

// ---------------------------------------------------------------------------
// F2-AC2 lead list and F2-AC7 call list
// ---------------------------------------------------------------------------

export type LeadListItem = {
  id: string;
  name: string;
  email: string;
  status: LeadStatus;
  score: number;
  band: ScoreBand;
  lastActivityAt: Date | null;
  agentName: string;
};

export type LeadList = {
  /** The leads matching the search, highest score first. */
  leads: LeadListItem[];
  /** Today's call list, from every open lead the viewer can see. */
  callList: LeadListItem[];
  /** True for the broker, who sees every agent's leads. */
  showAgent: boolean;
};

/** Score high to low, then name, then id, so the order never changes. */
function byScore(a: LeadListItem, b: LeadListItem): number {
  return (
    b.score - a.score ||
    a.name.localeCompare(b.name) ||
    (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
  );
}

export async function listLeads(search: LeadSearch): Promise<LeadList> {
  const { viewer } = await currentLeadViewer();
  const showAgent = viewer.role === "BROKER";
  if (!showAgent && viewer.agentProfileId === null) {
    return { leads: [], callList: [], showAgent };
  }
  const now = new Date();

  const rows = await db.lead.findMany({
    where: showAgent ? {} : { agentId: viewer.agentProfileId ?? undefined },
    select: {
      ...SCORED_LEAD_SELECT,
      id: true,
      name: true,
      email: true,
      lastContactedAt: true,
      createdAt: true,
      agent: { select: { user: { select: { name: true } } } },
    },
  });

  const scored = rows.map((row) => {
    const item: LeadListItem = {
      id: row.id,
      name: row.name,
      email: row.email,
      status: row.status,
      ...scoreOf(row, now),
      lastActivityAt: lastActivityAt(row),
      agentName: row.agent.user.name,
    };
    return {
      item,
      candidate: {
        ...item,
        lastContactedAt: row.lastContactedAt,
        createdAt: row.createdAt,
      },
    };
  });

  const items = scored.map(({ item }) => item);
  const byId = new Map(items.map((item) => [item.id, item]));
  const callList = buildCallList(
    scored.map(({ candidate }) => candidate),
    now,
  ).flatMap((candidate) => byId.get(candidate.id) ?? []);

  return {
    leads: filterLeads(items, search).sort(byScore),
    callList,
    showAgent,
  };
}

// ---------------------------------------------------------------------------
// F2-AC3 lead page
// ---------------------------------------------------------------------------

export type TimelineEntry = {
  id: string;
  type: ActivityType;
  body: string | null;
  createdAt: Date;
  authorName: string | null;
};

export type LeadDetail = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  status: LeadStatus;
  score: number;
  band: ScoreBand;
  lastContactedAt: Date | null;
  createdAt: Date;
  agentName: string;
  listing: { id: string; address: string; city: string } | null;
  /** Newest first. */
  timeline: TimelineEntry[];
};

/** The lead page, or null when the lead is missing or not the viewer's (F2-AC1). */
export async function getLeadDetail(
  leadId: string,
): Promise<LeadDetail | null> {
  const context = await currentLeadViewer();
  const now = new Date();

  const row = await db.lead.findUnique({
    where: { id: leadId },
    select: {
      ...SCORED_LEAD_SELECT,
      id: true,
      name: true,
      email: true,
      agentId: true,
      lastContactedAt: true,
      createdAt: true,
      agent: { select: { user: { select: { name: true } } } },
      listing: { select: { id: true, address: true, city: true } },
      activities: {
        select: {
          id: true,
          type: true,
          body: true,
          createdAt: true,
          author: { select: { name: true } },
        },
      },
    },
  });
  if (row === null) return null;
  if (!canAccessLead(context.viewer, row)) {
    logLeadDenied(context, leadId);
    return null;
  }

  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    status: row.status,
    ...scoreOf(row, now),
    lastContactedAt: row.lastContactedAt,
    createdAt: row.createdAt,
    agentName: row.agent.user.name,
    listing: row.listing,
    timeline: sortTimeline(
      row.activities.map((activity) => ({
        id: activity.id,
        type: activity.type,
        body: activity.body,
        createdAt: activity.createdAt,
        authorName: activity.author?.name ?? null,
      })),
    ),
  };
}
