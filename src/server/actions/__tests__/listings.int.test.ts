import { refresh } from "next/cache";
import { headers } from "next/headers";
import {
  afterAll,
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { setSaved } from "@/server/actions/listings";
import { ForbiddenError, UnauthenticatedError } from "@/server/auth";
import { db } from "@/server/db";
import { getSavedState, listSavedListings } from "@/server/listings";
import {
  createSignedInUser,
  createTestLead,
  createTestListing,
  type TestUser,
} from "@/server/test-utils/fixtures";
import { resetTables } from "@/server/test-utils/reset-db";

// The actions read the session from the request headers; each test picks whose they are.
vi.mock("next/headers", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/headers")>()),
  headers: vi.fn(),
}));
vi.mock("next/cache", () => ({
  refresh: vi.fn(),
  cacheTag: () => {},
  cacheLife: () => {},
}));

const NOW = new Date("2026-12-08T18:00:00.000Z");
const HOUR = 3_600_000;

function actAs(user: TestUser | null): void {
  vi.mocked(headers).mockResolvedValue(user?.headers ?? new Headers());
}

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) data.set(name, value);
  return data;
}

describe("F1-AC7 saved homes (integration)", () => {
  let warn: ReturnType<typeof vi.spyOn>;
  let agent: TestUser;
  let buyer: TestUser;
  let otherBuyer: TestUser;
  let oak: string;
  let elm: string;

  const saves = (userId: string) =>
    db.savedListing.findMany({
      where: { userId },
      select: { listingId: true },
    });

  const activities = (leadId: string) =>
    db.leadActivity.findMany({
      where: { leadId },
      select: { type: true, body: true, createdAt: true },
    });

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(NOW);
    vi.mocked(refresh).mockClear();
    await resetTables(db, "all");
    warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    agent = await createSignedInUser({
      name: "Avery Agent",
      email: "avery@example.test",
      role: "AGENT",
    });
    buyer = await createSignedInUser({
      name: "Hana Buyer",
      email: "hana@example.test",
      role: "HOMEBUYER",
    });
    otherBuyer = await createSignedInUser({
      name: "Omar Buyer",
      email: "omar@example.test",
      role: "HOMEBUYER",
    });
    oak = await createTestListing({
      agentProfileId: agent.agentProfileId,
      address: "12 Oak Lane",
    });
    elm = await createTestListing({
      agentProfileId: agent.agentProfileId,
      address: "9 Elm Court",
    });
    actAs(buyer);
  });

  afterEach(() => {
    warn.mockRestore();
    vi.useRealTimers();
  });

  afterAll(async () => {
    await resetTables(db, "all");
    await db.$disconnect();
  });

  describe("saving and unsaving", () => {
    it("F1-AC7 a homebuyer saves a listing", async () => {
      const result = await setSaved(
        null,
        form({ listingId: oak, save: "true" }),
      );

      expect(result).toEqual({ ok: true, data: { saved: true } });
      expect(await saves(buyer.id)).toEqual([{ listingId: oak }]);
      expect(await getSavedState(oak)).toEqual({
        status: "buyer",
        saved: true,
      });
      expect(refresh).toHaveBeenCalledOnce();
    });

    it("F1-AC7 saving twice keeps one saved home", async () => {
      await setSaved(null, form({ listingId: oak, save: "true" }));
      const again = await setSaved(
        null,
        form({ listingId: oak, save: "true" }),
      );

      expect(again).toEqual({ ok: true, data: { saved: true } });
      expect(await saves(buyer.id)).toHaveLength(1);
    });

    it("F1-AC7 a homebuyer unsaves a listing, and unsaving twice is fine", async () => {
      await setSaved(null, form({ listingId: oak, save: "true" }));

      expect(
        await setSaved(null, form({ listingId: oak, save: "false" })),
      ).toEqual({ ok: true, data: { saved: false } });
      expect(
        await setSaved(null, form({ listingId: oak, save: "false" })),
      ).toEqual({ ok: true, data: { saved: false } });
      expect(await saves(buyer.id)).toEqual([]);
      expect(await getSavedState(oak)).toEqual({
        status: "buyer",
        saved: false,
      });
    });

    it("F1-AC7 refuses a missing listing and bad input, and writes nothing", async () => {
      expect(
        await setSaved(null, form({ listingId: "missing", save: "true" })),
      ).toEqual({ ok: false, error: "This home is no longer available." });
      expect(
        await setSaved(null, form({ listingId: oak, save: "maybe" })),
      ).toMatchObject({ ok: false });
      expect(await setSaved(null, form({ save: "true" }))).toMatchObject({
        ok: false,
      });
      expect(await db.savedListing.count()).toBe(0);
    });
  });

  describe("who can save (A01)", () => {
    it("F1-AC7 a signed-out visitor is told to sign in, and nothing is saved", async () => {
      actAs(null);

      expect(
        await setSaved(null, form({ listingId: oak, save: "true" })),
      ).toEqual({ ok: false, error: "Sign in to save homes." });
      expect(await getSavedState(oak)).toEqual({ status: "signed-out" });
      expect(await db.savedListing.count()).toBe(0);
    });

    it("F1-AC7 an agent cannot save homes", async () => {
      actAs(agent);

      expect(
        await setSaved(null, form({ listingId: oak, save: "true" })),
      ).toEqual({ ok: false, error: "Only homebuyers can save homes." });
      expect(await getSavedState(oak)).toEqual({ status: "not-buyer" });
      expect(await db.savedListing.count()).toBe(0);
    });

    it("F1-AC7 unsaving only removes the signed-in buyer's own save", async () => {
      actAs(otherBuyer);
      await setSaved(null, form({ listingId: oak, save: "true" }));
      actAs(buyer);

      await setSaved(null, form({ listingId: oak, save: "false" }));

      expect(await saves(otherBuyer.id)).toEqual([{ listingId: oak }]);
    });
  });

  describe("/saved", () => {
    it("F1-AC7 lists the buyer's saved homes, newest first, and no one else's", async () => {
      await setSaved(null, form({ listingId: oak, save: "true" }));
      vi.setSystemTime(new Date(NOW.getTime() + HOUR));
      await setSaved(null, form({ listingId: elm, save: "true" }));
      actAs(otherBuyer);
      await setSaved(null, form({ listingId: oak, save: "true" }));
      actAs(buyer);

      const saved = await listSavedListings();

      expect(saved.map((listing) => listing.address)).toEqual([
        "9 Elm Court",
        "12 Oak Lane",
      ]);
      expect(saved[0]).toEqual({
        id: elm,
        address: "9 Elm Court",
        city: "Pasadena",
        price: 500_000,
        beds: 3,
        baths: 2,
        sqft: 1_500,
        propertyType: "HOUSE",
        status: "ACTIVE",
        photoUrl: "https://picsum.photos/seed/test-1/1200/800",
        listedAt: new Date("2026-11-01T17:00:00Z"),
      });
    });

    it("F1-AC7 /saved is for homebuyers only", async () => {
      actAs(null);
      await expect(listSavedListings()).rejects.toBeInstanceOf(
        UnauthenticatedError,
      );
      actAs(agent);
      await expect(listSavedListings()).rejects.toBeInstanceOf(ForbiddenError);
    });
  });

  describe("the buyer's lead timeline (F2-AC3)", () => {
    it("F1-AC7 saving adds a 'Saved home' entry to the buyer's open leads only", async () => {
      const open = await createTestLead({
        agentProfileId: agent.agentProfileId,
        name: "Hana Buyer",
        email: "hana@example.test",
      });
      const closed = await createTestLead({
        agentProfileId: agent.agentProfileId,
        name: "Hana Buyer",
        email: "hana@example.test",
        status: "CLOSED",
      });
      await db.lead.updateMany({
        where: { id: { in: [open, closed] } },
        data: { buyerId: buyer.id },
      });

      await setSaved(null, form({ listingId: oak, save: "true" }));
      await setSaved(null, form({ listingId: oak, save: "true" }));
      await setSaved(null, form({ listingId: oak, save: "false" }));

      expect(await activities(open)).toEqual([
        { type: "SAVED_HOME", body: "Saved 12 Oak Lane", createdAt: NOW },
      ]);
      expect(await activities(closed)).toEqual([]);
    });

    it("F1-AC7 unsaving and saving again never adds a second entry for the same home", async () => {
      const open = await createTestLead({
        agentProfileId: agent.agentProfileId,
        name: "Hana Buyer",
        email: "hana@example.test",
      });
      await db.lead.update({
        where: { id: open },
        data: { buyerId: buyer.id },
      });

      for (let i = 0; i < 3; i += 1) {
        await setSaved(null, form({ listingId: oak, save: "true" }));
        await setSaved(null, form({ listingId: oak, save: "false" }));
      }
      await setSaved(null, form({ listingId: elm, save: "true" }));

      expect(
        (await activities(open)).map((entry) => entry.body).sort(),
      ).toEqual(["Saved 12 Oak Lane", "Saved 9 Elm Court"]);
    });
  });
});
