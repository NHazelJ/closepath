import "server-only";

import { Prisma } from "@/generated/prisma/client";
import { routeLead } from "@/lib/domain/lead-routing";
import {
  type MoveDirection,
  nextPriority,
  ruleToSwapWith,
} from "@/lib/domain/routing-rule-order";
import type { RoutingRuleFormValues } from "@/lib/validation/routing";
import { checkRole, requireRole } from "@/server/auth";
import { db } from "@/server/db";

/**
 * F4 routing data access (ADR-4): the broker's rule management (F4-AC3, broker only per
 * F4-AC1) and the agent assignment for a new lead (F4-AC3 to F4-AC5).
 */

export type RoutingRuleRow = {
  id: string;
  priority: number;
  cities: string[];
  minPrice: number | null;
  maxPrice: number | null;
  agentId: string;
  agentName: string;
  agentActive: boolean;
};

export type RoutingAgentOption = { id: string; name: string; active: boolean };

export type RoutingPageData = {
  /** Highest priority (lowest number) first. */
  rules: RoutingRuleRow[];
  /** Every agent, by name, for the rule form. */
  agents: RoutingAgentOption[];
};

export type RuleWriteRefusal =
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "AGENT_NOT_FOUND"
  | "AT_EDGE"
  | "CHANGED";

export type RuleWriteResult =
  { ok: true; ruleId: string } | { ok: false; reason: RuleWriteRefusal };

/** What assignment reads and writes; `db` or a transaction's client. */
export type RoutingClient = Pick<
  Prisma.TransactionClient,
  "routingRule" | "agentProfile"
>;

// ---------------------------------------------------------------------------
// F4-AC3 rule management (broker only, F4-AC1)
// ---------------------------------------------------------------------------

/** The rules and agents for /broker/routing. Throws for anyone but the broker. */
export async function getRoutingRules(): Promise<RoutingPageData> {
  await requireRole("BROKER");
  const [rules, agents] = await Promise.all([
    db.routingRule.findMany({
      orderBy: { priority: "asc" },
      select: {
        id: true,
        priority: true,
        cities: true,
        minPrice: true,
        maxPrice: true,
        agentId: true,
        agent: { select: { active: true, user: { select: { name: true } } } },
      },
    }),
    db.agentProfile.findMany({
      orderBy: { user: { name: "asc" } },
      select: { id: true, active: true, user: { select: { name: true } } },
    }),
  ]);
  return {
    rules: rules.map(({ agent, ...rule }) => ({
      ...rule,
      agentName: agent.user.name,
      agentActive: agent.active,
    })),
    agents: agents.map((agent) => ({
      id: agent.id,
      name: agent.user.name,
      active: agent.active,
    })),
  };
}

/** True for a unique-constraint clash: two rule writes raced for one priority. */
function isPriorityClash(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  );
}

/** Adds the rule after the last one. Rules may name an inactive agent (F4-AC5). */
export async function createRoutingRule(
  input: RoutingRuleFormValues,
): Promise<RuleWriteResult> {
  const access = await checkRole("BROKER");
  if (!access.ok) return access;
  const agent = await db.agentProfile.findUnique({
    where: { id: input.agentId },
    select: { id: true },
  });
  if (agent === null) return { ok: false, reason: "AGENT_NOT_FOUND" };

  try {
    const rule = await db.$transaction(async (tx) => {
      const rules = await tx.routingRule.findMany({
        select: { id: true, priority: true },
      });
      return tx.routingRule.create({
        data: { ...input, priority: nextPriority(rules) },
        select: { id: true },
      });
    });
    return { ok: true, ruleId: rule.id };
  } catch (error) {
    if (isPriorityClash(error)) return { ok: false, reason: "CHANGED" };
    throw error;
  }
}

/** Swaps the rule with the one before (up) or after (down) it. */
export async function moveRoutingRule(
  ruleId: string,
  direction: MoveDirection,
): Promise<RuleWriteResult> {
  const access = await checkRole("BROKER");
  if (!access.ok) return access;
  try {
    return await db.$transaction(async (tx): Promise<RuleWriteResult> => {
      const rules = await tx.routingRule.findMany({
        select: { id: true, priority: true },
      });
      const rule = rules.find((candidate) => candidate.id === ruleId);
      if (rule === undefined) return { ok: false, reason: "NOT_FOUND" };
      const otherId = ruleToSwapWith(rules, ruleId, direction);
      const other = rules.find((candidate) => candidate.id === otherId);
      if (other === undefined) return { ok: false, reason: "AT_EDGE" };

      // Priorities are unique, so park one rule below every real priority first.
      await tx.routingRule.update({
        where: { id: rule.id },
        data: { priority: -1 },
      });
      await tx.routingRule.update({
        where: { id: other.id },
        data: { priority: rule.priority },
      });
      await tx.routingRule.update({
        where: { id: rule.id },
        data: { priority: other.priority },
      });
      return { ok: true, ruleId };
    });
  } catch (error) {
    if (isPriorityClash(error)) return { ok: false, reason: "CHANGED" };
    throw error;
  }
}

export async function deleteRoutingRule(
  ruleId: string,
): Promise<RuleWriteResult> {
  const access = await checkRole("BROKER");
  if (!access.ok) return access;
  const { count } = await db.routingRule.deleteMany({ where: { id: ruleId } });
  if (count === 0) return { ok: false, reason: "NOT_FOUND" };
  return { ok: true, ruleId };
}

// ---------------------------------------------------------------------------
// F4-AC3 to F4-AC5 new-lead assignment
// ---------------------------------------------------------------------------

/** Tries before assigning without the round-robin guard. */
const ASSIGN_ATTEMPTS = 5;

/**
 * The agent for a new lead about `listing`: routeLead over the rules and agents, then the
 * chosen agent's lastAssignedAt moves to `now` (the round-robin cursor, F4-AC4). The
 * update only applies if nobody moved that cursor since we read it, so two leads at the
 * same moment can't both go to the same "least recent" agent; on a clash it routes
 * again with fresh data. With no active agent, the lead stays with the listing's agent.
 *
 * No session check: it runs for a visitor's "Request info". Call it inside the
 * transaction that creates the lead, in place of `agentId: listing.agentId`.
 */
export async function assignNewLeadAgent(
  client: RoutingClient,
  listing: { city: string; price: number; agentId: string },
  now: Date,
): Promise<string> {
  for (let attempt = 1; attempt <= ASSIGN_ATTEMPTS; attempt += 1) {
    const rules = await client.routingRule.findMany({
      select: {
        id: true,
        priority: true,
        cities: true,
        minPrice: true,
        maxPrice: true,
        agentId: true,
      },
    });
    const agents = await client.agentProfile.findMany({
      select: { id: true, active: true, lastAssignedAt: true },
    });
    const decision = routeLead(
      { city: listing.city, price: listing.price },
      rules,
      agents,
    );
    if (decision === null) return listing.agentId;

    const seen =
      agents.find((agent) => agent.id === decision.agentId)?.lastAssignedAt ??
      null;
    const guard = attempt < ASSIGN_ATTEMPTS ? { lastAssignedAt: seen } : {};
    // active: true re-checks F4-AC5 at write time, so an agent deactivated since the
    // read isn't assigned; the miss routes again with fresh data (#59 review).
    const { count } = await client.agentProfile.updateMany({
      where: { id: decision.agentId, active: true, ...guard },
      data: { lastAssignedAt: now },
    });
    if (count === 1) return decision.agentId;
  }
  return listing.agentId;
}
