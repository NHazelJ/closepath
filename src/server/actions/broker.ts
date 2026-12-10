"use server";

/**
 * F4-AC6 broker actions: reassign a lead to another agent.
 */

export type ReassignActionResult =
  { ok: true; data: { activityId: string } } | { ok: false; error: string };

export const reassign: (
  previous: ReassignActionResult | null,
  formData: FormData,
) => Promise<ReassignActionResult> = async () => ({
  ok: false,
  error: "Not implemented.",
});
