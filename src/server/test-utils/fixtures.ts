import "server-only";

import { headers } from "next/headers";
import { vi } from "vitest";

import type { ActivityType, LeadStatus } from "@/generated/prisma/client";
import type { Role } from "@/lib/auth-rules";
import { auth } from "@/server/auth";
import { db } from "@/server/db";

/**
 * Integration-test fixtures: fictional users with real sessions, leads, and helpers for
 * the mocked request headers and the security log.
 * Users sign up through Better Auth (hashed password), then get their role as the seed does.
 */

export const TEST_PASSWORD = "correct-horse-battery";

export type TestUser = {
  id: string;
  name: string;
  role: Role;
  /** Request headers carrying the session cookie, for a mocked `headers()`. */
  headers: Headers;
  /** The AgentProfile id for an agent, else null. */
  agentProfileId: string | null;
};

type TestUserInput = { name: string; email: string; role: Role };

const createAgentProfile = (userId: string) =>
  db.agentProfile.create({
    data: { userId, phone: "555-0100" },
    select: { id: true },
  });

/** A user with TEST_PASSWORD and the role, plus an agent profile for an agent. Not signed in. */
export async function createTestUser(
  input: TestUserInput,
): Promise<Omit<TestUser, "headers">> {
  const { user } = await auth.api.signUpEmail({
    body: { name: input.name, email: input.email, password: TEST_PASSWORD },
  });
  if (input.role !== "HOMEBUYER") {
    await db.user.update({
      where: { id: user.id },
      data: { role: input.role },
    });
  }
  const agentProfileId =
    input.role === "AGENT" ? (await createAgentProfile(user.id)).id : null;
  return { id: user.id, name: input.name, role: input.role, agentProfileId };
}

/** Signs in with TEST_PASSWORD and returns request headers carrying the session cookie. */
async function signInHeaders(email: string): Promise<Headers> {
  const { headers: response } = await auth.api.signInEmail({
    body: { email, password: TEST_PASSWORD },
    returnHeaders: true,
  });
  const cookie = response
    .getSetCookie()
    .map((setCookie) => setCookie.split(";")[0])
    .join("; ");
  return new Headers({ cookie });
}

export async function createSignedInUser(
  input: TestUserInput,
): Promise<TestUser> {
  const user = await createTestUser(input);
  return { ...user, headers: await signInHeaders(input.email) };
}

/**
 * An agent and their profile, written straight to the database: no password or session,
 * for tests that only need someone to own a listing. Returns the profile.
 */
export async function createTestAgent(): Promise<{ id: string }> {
  const user = await db.user.create({
    data: { name: "Avery Agent", email: "avery@example.test", role: "AGENT" },
    select: { id: true },
  });
  return createAgentProfile(user.id);
}

/**
 * Makes the mocked `headers()` return this user's session, or none. The test file must
 * mock it first: `vi.mock("next/headers", ...)` is hoisted, so it can't live here.
 */
export function actAs(user: TestUser | null): void {
  vi.mocked(headers).mockResolvedValue(user?.headers ?? new Headers());
}

export type CapturedWarnings = {
  /** Every console.warn line so far, joined, to look for logged security events (A09). */
  text: () => string;
  restore: () => void;
};

/** Silences console.warn and records it. Call restore() in afterEach. */
export function captureWarnings(): CapturedWarnings {
  const spy = vi.spyOn(console, "warn").mockImplementation(() => {});
  return {
    text: () =>
      spy.mock.calls.map((call: unknown[]) => call.join(" ")).join("\n"),
    restore: () => spy.mockRestore(),
  };
}

type TestActivity = {
  type: ActivityType;
  createdAt: Date;
  body?: string;
  authorId?: string;
};

/** A website lead assigned to `agentProfileId`, with the given timeline. Returns its id. */
export async function createTestLead(input: {
  agentProfileId: string | null;
  name: string;
  email: string;
  phone?: string;
  status?: LeadStatus;
  lastContactedAt?: Date;
  activities?: TestActivity[];
}): Promise<string> {
  if (input.agentProfileId === null) {
    throw new Error("createTestLead needs an agent's profile id.");
  }
  const lead = await db.lead.create({
    data: {
      name: input.name,
      email: input.email,
      phone: input.phone ?? null,
      status: input.status ?? "NEW",
      agentId: input.agentProfileId,
      lastContactedAt: input.lastContactedAt ?? null,
      activities: { create: input.activities ?? [] },
    },
    select: { id: true },
  });
  return lead.id;
}

/** An ACTIVE fictional listing for `agentProfileId`, with any fields overridden. Returns its id. */
export async function createTestListing(input: {
  agentProfileId: string | null;
  address?: string;
  status?: "ACTIVE" | "PENDING" | "SOLD";
}): Promise<string> {
  if (input.agentProfileId === null) {
    throw new Error("createTestListing needs an agent's profile id.");
  }
  const listing = await db.listing.create({
    data: {
      address: input.address ?? "1 Example St",
      city: "Pasadena",
      zip: "91101",
      price: 500_000,
      beds: 3,
      baths: 2,
      sqft: 1_500,
      yearBuilt: 2000,
      propertyType: "HOUSE",
      description: "A fictional test home.",
      status: input.status ?? "ACTIVE",
      photos: ["https://picsum.photos/seed/test-1/1200/800"],
      listedAt: new Date("2026-11-01T17:00:00Z"),
      agentId: input.agentProfileId,
    },
    select: { id: true },
  });
  return listing.id;
}
