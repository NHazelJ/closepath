import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import { buildCallList, type CallListCandidate } from "@/lib/domain/call-list";
import { ascending } from "@/lib/domain/compare";
import {
  canAccessLead,
  type LeadViewer,
  visibleLeadScope,
} from "@/lib/domain/lead-access";
import { filterLeads, type LeadSearch } from "@/lib/domain/lead-list";
import { findLeadToMerge } from "@/lib/domain/lead-merge";
import { toScoreInput } from "@/lib/domain/lead-score-input";
import {
  type LeadStatus,
  type ScoreBand,
  scoreBand,
  scoreLead,
} from "@/lib/domain/lead-scoring";
import {
  type ActivityType,
  sortTimeline,
  statusChangeBody,
} from "@/lib/domain/lead-timeline";
import type { RequestInfoInput } from "@/lib/validation/leads";
import {
  authRefusal,
  type CurrentUser,
  logSecurityEvent,
  requireRole,
} from "@/server/auth";
import { db, lockForTransaction } from "@/server/db";
import { assignNewLeadAgent } from "@/server/routing";

/**
 * F2 lead CRM data access (ADR-4): the reads for the lead pages and the writes behind
 * the lead actions. Every function checks the role first, then ownership with
 * canAccessLead (F2-AC1). Scores are computed on read with the current time (F2-AC5).
 * User-specific, so never cached (ADR-11).
 */

// ---------------------------------------------------------------------------
// Access
// ---------------------------------------------------------------------------

type LeadViewerContext = { user: CurrentUser; viewer: LeadViewer };

/** The signed-in agent or broker, with their agent profile id. Throws for anyone else. */
async function currentLeadViewer(): Promise<LeadViewerContext> {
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

/**
 * The lead row if the viewer may see it, else null (F2-AC1). Someone else's lead looks
 * the same as a missing one, so a guessed id reveals nothing; the denial is logged (A09).
 */
function accessibleOrNull<Row extends { agentId: string }>(
  { user, viewer }: LeadViewerContext,
  leadId: string,
  row: Row | null,
): Row | null {
  if (row === null || canAccessLead(viewer, row)) return row;
  logSecurityEvent({
    type: "auth.access_denied",
    userId: user.id,
    role: user.role,
    resource: `lead:${leadId}`,
    reason: "not_assigned",
  });
  return null;
}

/**
 * The leads the viewer may see, from visibleLeadScope (F2-AC1): all for the broker, an
 * agent's own, or none (null) for anyone else. Never an empty filter by mistake.
 */
function visibleLeadsWhere(viewer: LeadViewer): Prisma.LeadWhereInput | null {
  const scope = visibleLeadScope(viewer);
  if (scope === "ALL") return {};
  if (scope === "NONE") return null;
  return { agentId: scope.agentId };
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

/** The scoring fields plus what both the lead list and the lead page show. */
const LEAD_SELECT = {
  ...SCORED_LEAD_SELECT,
  id: true,
  name: true,
  email: true,
  agentId: true,
  lastContactedAt: true,
  createdAt: true,
  agent: { select: { user: { select: { name: true } } } },
} satisfies Prisma.LeadSelect;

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
    b.score - a.score || a.name.localeCompare(b.name) || ascending(a.id, b.id)
  );
}

/**
 * Loads every lead the viewer can see, with what scoring needs, then scores, filters and
 * sorts in memory: the score depends on `now`, so the database can't sort by it. Fine for
 * one small brokerage; with thousands of leads this would need a stored score or paging.
 */
export async function listLeads(search: LeadSearch): Promise<LeadList> {
  const { viewer } = await currentLeadViewer();
  const showAgent = viewer.role === "BROKER";
  const where = visibleLeadsWhere(viewer);
  if (where === null) return { leads: [], callList: [], showAgent };
  const now = new Date();

  const rows = await db.lead.findMany({ where, select: LEAD_SELECT });

  // Each lead with the two extra fields the call list orders by. Only `item`, the
  // fields the pages show, is returned.
  const candidates = rows.map(
    (row): CallListCandidate & { item: LeadListItem } => {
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
        ...item,
        lastContactedAt: row.lastContactedAt,
        createdAt: row.createdAt,
        item,
      };
    },
  );
  const items = candidates.map(({ item }) => item);

  return {
    leads: filterLeads(items, search).sort(byScore),
    callList: buildCallList(candidates, now).map(({ item }) => item),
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

  const row = accessibleOrNull(
    context,
    leadId,
    await db.lead.findUnique({
      where: { id: leadId },
      select: {
        ...LEAD_SELECT,
        listing: { select: { id: true, address: true, city: true } },
        // Replaces SCORED_LEAD_SELECT.activities with a superset: scoring still gets
        // type and createdAt, and the timeline also gets the id, body and author.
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
    }),
  );
  if (row === null) return null;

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

// ---------------------------------------------------------------------------
// F2-AC4 writes: notes, calls and status changes
// ---------------------------------------------------------------------------

/** Why a write was refused; the Server Action turns this into a message. */
export type LeadWriteRefusal =
  "UNAUTHENTICATED" | "FORBIDDEN" | "NOT_FOUND" | "SAME_STATUS" | "CHANGED";

export type LeadWriteResult =
  { ok: true; activityId: string } | { ok: false; reason: LeadWriteRefusal };

type WriteAccess =
  | {
      ok: true;
      context: LeadViewerContext;
      lead: { id: string; status: LeadStatus };
    }
  | { ok: false; reason: LeadWriteRefusal };

/** The role check, then the owner check (F2-AC1). Fails closed on any other error. */
async function authorizeLeadWrite(leadId: string): Promise<WriteAccess> {
  let context: LeadViewerContext;
  try {
    context = await currentLeadViewer();
  } catch (error) {
    return { ok: false, reason: authRefusal(error) };
  }
  const lead = accessibleOrNull(
    context,
    leadId,
    await db.lead.findUnique({
      where: { id: leadId },
      select: { id: true, status: true, agentId: true },
    }),
  );
  if (lead === null) return { ok: false, reason: "NOT_FOUND" };
  return { ok: true, context, lead };
}

/** Adds a NOTE to the timeline, by the signed-in user, now. */
export async function addLeadNote(
  leadId: string,
  body: string,
): Promise<LeadWriteResult> {
  const access = await authorizeLeadWrite(leadId);
  if (!access.ok) return access;

  const activity = await db.leadActivity.create({
    data: {
      leadId: access.lead.id,
      type: "NOTE",
      body,
      authorId: access.context.user.id,
      createdAt: new Date(),
    },
    select: { id: true },
  });
  return { ok: true, activityId: activity.id };
}

/** Adds a CALL and marks the lead contacted now. Only a call counts as contact (F2-AC7). */
export async function logLeadCall(
  leadId: string,
  body: string | undefined,
): Promise<LeadWriteResult> {
  const access = await authorizeLeadWrite(leadId);
  if (!access.ok) return access;

  const now = new Date();
  const [activity] = await db.$transaction([
    db.leadActivity.create({
      data: {
        leadId: access.lead.id,
        type: "CALL",
        body: body ?? null,
        authorId: access.context.user.id,
        createdAt: now,
      },
      select: { id: true },
    }),
    db.lead.update({
      where: { id: access.lead.id },
      data: { lastContactedAt: now },
      select: { id: true },
    }),
  ]);
  return { ok: true, activityId: activity.id };
}

/** Changes the status and records "OLD → NEW". Never counts as contact. */
export async function changeLeadStatus(
  leadId: string,
  to: LeadStatus,
): Promise<LeadWriteResult> {
  const access = await authorizeLeadWrite(leadId);
  if (!access.ok) return access;

  const from = access.lead.status;
  if (from === to) return { ok: false, reason: "SAME_STATUS" };

  const activity = await db.$transaction(async (tx) => {
    // Only if the status is still what we read, so two changes at once can't both log.
    const { count } = await tx.lead.updateMany({
      where: { id: access.lead.id, status: from },
      data: { status: to },
    });
    if (count === 0) return null;
    return tx.leadActivity.create({
      data: {
        leadId: access.lead.id,
        type: "STATUS_CHANGE",
        body: statusChangeBody(from, to),
        authorId: access.context.user.id,
        createdAt: new Date(),
      },
      select: { id: true },
    });
  });
  if (activity === null) return { ok: false, reason: "CHANGED" };
  return { ok: true, activityId: activity.id };
}

// ---------------------------------------------------------------------------
// F1-AC8 and F1-AC9 public writes: the listing page's "Request info" form
// ---------------------------------------------------------------------------

export type InquiryResult =
  | { ok: true; leadId: string; merged: boolean }
  | { ok: false; reason: "LISTING_NOT_FOUND" };

/**
 * Records a "Request info" from a visitor. Public: no session, so the only inputs are the
 * validated form fields; the agent, source and buyer are decided here, never by the form.
 *
 * - F1-AC9: an email that asked within 24 hours (any listing) gets an INQUIRY added to
 *   that lead.
 * - F1-AC8: otherwise a new WEBSITE lead, assigned by F4 routing (a matching rule, else
 *   round-robin), linked to the homebuyer account with that email if there is one (F2-AC5).
 *
 * The timeline entry names the listing, since a merged lead can ask about several.
 */
export async function createInquiry(
  input: RequestInfoInput,
): Promise<InquiryResult> {
  const now = new Date();
  const listing = await db.listing.findFirst({
    where: { id: input.listingId, status: "ACTIVE" },
    select: { id: true, address: true, city: true, price: true, agentId: true },
  });
  if (listing === null) return { ok: false, reason: "LISTING_NOT_FOUND" };

  const body = `About ${listing.address}: ${input.message}`;

  // One email at a time (security review #3), so a burst of requests can't each see
  // "no lead yet" and create duplicates. The schema has already lowercased the email.
  return db.$transaction(async (tx): Promise<InquiryResult> => {
    await lockForTransaction(tx, `inquiry:${input.email}`);

    // Insensitive, to catch older leads stored in mixed case. findLeadToMerge compares
    // the emails exactly again, so ILIKE wildcards (_ and %) can't widen the match.
    const candidates = await tx.lead.findMany({
      where: { email: { equals: input.email, mode: "insensitive" } },
      select: {
        id: true,
        email: true,
        activities: {
          where: { type: "INQUIRY" },
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { createdAt: true },
        },
      },
    });
    const mergeId = findLeadToMerge(
      candidates.map((lead) => ({
        id: lead.id,
        email: lead.email,
        lastInquiryAt: lead.activities[0]?.createdAt ?? null,
      })),
      input.email,
      now,
    );
    if (mergeId !== null) {
      await tx.leadActivity.create({
        data: { leadId: mergeId, type: "INQUIRY", body, createdAt: now },
        select: { id: true },
      });
      return { ok: true, leadId: mergeId, merged: true };
    }

    // Exact match (security review #6): accounts store lowercased emails, and an
    // insensitive match is an ILIKE where "_" would match any character.
    const buyer = await tx.user.findFirst({
      where: { email: input.email, role: "HOMEBUYER" },
      select: { id: true },
    });
    // F4 routing, as the last step before the insert: a repeat request returned above
    // without moving the round-robin cursor, and its row lock is held only briefly
    // (#18 security review #1).
    const agentId = await assignNewLeadAgent(tx, listing, now);
    const lead = await tx.lead.create({
      data: {
        name: input.name,
        email: input.email,
        phone: input.phone ?? null,
        source: "WEBSITE",
        listingId: listing.id,
        agentId,
        buyerId: buyer?.id ?? null,
        activities: { create: { type: "INQUIRY", body, createdAt: now } },
      },
      select: { id: true },
    });
    return { ok: true, leadId: lead.id, merged: false };
  });
}
