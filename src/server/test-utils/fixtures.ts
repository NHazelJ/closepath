import "server-only";

import type { ActivityType, LeadStatus } from "@/generated/prisma/client";
import type { Role } from "@/lib/auth-rules";
import { auth } from "@/server/auth";
import { db } from "@/server/db";

/**
 * Integration-test fixtures: fictional users with real sessions, and leads.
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

export async function createSignedInUser(input: {
  name: string;
  email: string;
  role: Role;
}): Promise<TestUser> {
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
    input.role === "AGENT"
      ? (
          await db.agentProfile.create({
            data: { userId: user.id, phone: "555-0100" },
            select: { id: true },
          })
        ).id
      : null;

  const { headers } = await auth.api.signInEmail({
    body: { email: input.email, password: TEST_PASSWORD },
    returnHeaders: true,
  });
  const cookie = headers
    .getSetCookie()
    .map((setCookie) => setCookie.split(";")[0])
    .join("; ");

  return {
    id: user.id,
    name: input.name,
    role: input.role,
    headers: new Headers({ cookie }),
    agentProfileId,
  };
}

export type TestActivity = {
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
