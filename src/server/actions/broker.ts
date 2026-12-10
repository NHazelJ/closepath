"use server";

import { refresh } from "next/cache";

import { reassignLeadSchema } from "@/lib/validation/leads";
import { reassignLead, type ReassignRefusal } from "@/server/broker";

/**
 * F4-AC6 broker actions: reassign a lead to another agent. Validates (Zod), then calls the
 * DAL, which checks the broker role (F4-AC1); then it refreshes. Failures come back as
 * `{ ok: false, error }`, never as thrown errors (A10).
 */

export type ReassignActionResult =
  { ok: true; data: { activityId: string } } | { ok: false; error: string };

const REFUSAL_MESSAGES: Record<ReassignRefusal, string> = {
  UNAUTHENTICATED: "Sign in to continue.",
  FORBIDDEN: "Only the broker can reassign leads.",
  NOT_FOUND: "Lead not found.",
  AGENT_NOT_FOUND: "That agent was not found.",
  AGENT_INACTIVE: "That agent is inactive and can't receive leads.",
  SAME_AGENT: "This lead is already assigned to that agent.",
  CHANGED: "This lead just changed. Reload the page and try again.",
};

function field(formData: FormData, name: string): unknown {
  const value = formData.get(name);
  return value === null ? undefined : value;
}

export async function reassign(
  _previous: ReassignActionResult | null,
  formData: FormData,
): Promise<ReassignActionResult> {
  try {
    const parsed = reassignLeadSchema.safeParse({
      leadId: field(formData, "leadId"),
      agentId: field(formData, "agentId"),
    });
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Check the form.",
      };
    }
    const result = await reassignLead(parsed.data.leadId, parsed.data.agentId);
    if (!result.ok) {
      return { ok: false, error: REFUSAL_MESSAGES[result.reason] };
    }
    refresh();
    return { ok: true, data: { activityId: result.activityId } };
  } catch (error) {
    console.error(
      JSON.stringify({
        level: "error",
        at: new Date().toISOString(),
        type: "broker.action_failed",
        reason: error instanceof Error ? error.name : "UNKNOWN",
      }),
    );
    return { ok: false, error: "Something went wrong. Please try again." };
  }
}
