import "server-only";

import {
  type BrokerDashboard,
  buildBrokerDashboard,
} from "@/lib/domain/broker-dashboard";
import {
  checkReassignment,
  reassignmentEmail,
  reassignmentNote,
} from "@/lib/domain/lead-reassignment";
import { checkRole, getCurrentUser, requireRole } from "@/server/auth";
import { db } from "@/server/db";
import { sendEmail } from "@/server/email";

/**
 * F4 broker data access (ADR-4): the dashboard and manual reassignment. Broker only
 * (F4-AC1). User-specific, so never cached (ADR-11).
 */

export type AgentOption = { id: string; name: string };

export type ReassignRefusal =
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "AGENT_NOT_FOUND"
  | "AGENT_INACTIVE"
  | "SAME_AGENT"
  | "CHANGED";

export type ReassignResult =
  { ok: true; activityId: string } | { ok: false; reason: ReassignRefusal };

/** F4-AC2: the team numbers. Throws for anyone but the broker (F4-AC1). */
export async function getBrokerDashboard(): Promise<BrokerDashboard> {
  await requireRole("BROKER");
  const [leads, showings, agents] = await Promise.all([
    db.lead.findMany({
      select: {
        agentId: true,
        status: true,
        createdAt: true,
        // The first call is the first contact (F2-AC7).
        activities: {
          where: { type: "CALL" },
          orderBy: { createdAt: "asc" },
          take: 1,
          select: { createdAt: true },
        },
      },
    }),
    db.showing.findMany({
      where: { status: { in: ["REQUESTED", "CONFIRMED"] } },
      select: { agentId: true, startsAt: true, status: true },
    }),
    db.agentProfile.findMany({
      select: { id: true, active: true, user: { select: { name: true } } },
    }),
  ]);

  return buildBrokerDashboard(
    {
      leads: leads.map((lead) => ({
        agentId: lead.agentId,
        status: lead.status,
        createdAt: lead.createdAt,
        firstContactAt: lead.activities[0]?.createdAt ?? null,
      })),
      showings,
      agents: agents.map((agent) => ({
        id: agent.id,
        name: agent.user.name,
        active: agent.active,
      })),
    },
    new Date(),
  );
}

/** F4-AC6: the active agents, by name, for the broker's reassign form; null for anyone else. */
export async function getReassignTargets(): Promise<AgentOption[] | null> {
  const user = await getCurrentUser();
  if (user?.role !== "BROKER") return null;
  const agents = await db.agentProfile.findMany({
    where: { active: true },
    orderBy: { user: { name: "asc" } },
    select: { id: true, user: { select: { name: true } } },
  });
  return agents.map((agent) => ({ id: agent.id, name: agent.user.name }));
}

const APP_URL = process.env.BETTER_AUTH_URL ?? "http://localhost:3000";

/**
 * F4-AC6: moves a lead to another active agent, records it in the timeline and emails
 * the new agent, all in one transaction. Broker only (F4-AC1).
 */
export async function reassignLead(
  leadId: string,
  toAgentId: string,
): Promise<ReassignResult> {
  const access = await checkRole("BROKER");
  if (!access.ok) return access;
  const broker = access.user;

  const lead = await db.lead.findUnique({
    where: { id: leadId },
    select: {
      id: true,
      name: true,
      agentId: true,
      agent: { select: { user: { select: { name: true } } } },
    },
  });
  if (lead === null) return { ok: false, reason: "NOT_FOUND" };

  const target = await db.agentProfile.findUnique({
    where: { id: toAgentId },
    select: {
      id: true,
      active: true,
      user: { select: { name: true, email: true } },
    },
  });
  const check = checkReassignment(lead.agentId, target);
  if (check !== "OK") return { ok: false, reason: check };
  if (target === null) return { ok: false, reason: "AGENT_NOT_FOUND" };

  return db.$transaction(async (tx): Promise<ReassignResult> => {
    // Re-check "active" at write time (F4-AC5, security review of #18): this no-op
    // write only matches an active agent, and it locks the row until commit, so a
    // deactivation can't land between this check and the reassignment.
    const stillActive = await tx.agentProfile.updateMany({
      where: { id: target.id, active: true },
      data: { active: true },
    });
    if (stillActive.count === 0) return { ok: false, reason: "AGENT_INACTIVE" };

    // Only if the lead still has the agent we read, so two reassignments can't both log.
    const { count } = await tx.lead.updateMany({
      where: { id: lead.id, agentId: lead.agentId },
      data: { agentId: target.id },
    });
    if (count === 0) return { ok: false, reason: "CHANGED" };
    const created = await tx.leadActivity.create({
      data: {
        leadId: lead.id,
        type: "REASSIGNMENT",
        body: reassignmentNote(lead.agent.user.name, target.user.name),
        authorId: broker.id,
        createdAt: new Date(),
      },
      select: { id: true },
    });
    await sendEmail(
      {
        to: target.user.email,
        ...reassignmentEmail({
          agentName: target.user.name,
          leadName: lead.name,
          leadUrl: new URL(`/agent/leads/${lead.id}`, APP_URL).toString(),
        }),
        leadId: lead.id,
      },
      tx,
    );
    return { ok: true, activityId: created.id };
  });
}
