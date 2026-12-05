import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import { db } from "@/server/db";
import { findListings, getListingDetail } from "@/server/listings";
import { resetTables } from "@/server/test-utils/reset-db";

// cacheTag and cacheLife only work inside a Next.js render; here they do nothing.
vi.mock("next/cache", () => ({ cacheTag: () => {}, cacheLife: () => {} }));

type ListingInput = Partial<{
  address: string;
  city: string;
  price: number;
  beds: number;
  baths: number;
  sqft: number;
  propertyType: string;
  status: "ACTIVE" | "PENDING" | "SOLD";
  photos: string[];
  listedAt: Date;
}>;

async function createAgent() {
  const user = await db.user.create({
    data: { name: "Avery Agent", email: "avery@example.test", role: "AGENT" },
  });
  return db.agentProfile.create({
    data: { userId: user.id, phone: "555-0100" },
  });
}

async function createListing(agentId: string, input: ListingInput = {}) {
  return db.listing.create({
    data: {
      address: "1 Example St",
      city: "Pasadena",
      zip: "91101",
      price: 500_000,
      beds: 3,
      baths: 2,
      sqft: 1_500,
      yearBuilt: 2000,
      propertyType: "HOUSE",
      description: "A fictional test home.",
      status: "ACTIVE",
      photos: ["https://picsum.photos/seed/test-1/1200/800"],
      listedAt: new Date("2026-11-01T17:00:00Z"),
      ...input,
      agentId,
    },
  });
}

beforeEach(async () => {
  await resetTables(db, "all");
});

afterAll(async () => {
  await resetTables(db, "all");
  await db.$disconnect();
});

describe("findListings (DAL)", () => {
  it("F1-AC1 returns only active listings, with the fields the card shows", async () => {
    const agent = await createAgent();
    const active = await createListing(agent.id, {
      address: "8489 Somerset Road",
      price: 884_000,
      beds: 3,
      baths: 2.5,
      sqft: 1_221,
      photos: [
        "https://picsum.photos/seed/a-1/1200/800",
        "https://picsum.photos/seed/a-2/1200/800",
      ],
    });
    await createListing(agent.id, { status: "PENDING" });
    await createListing(agent.id, { status: "SOLD" });

    const { result } = await findListings({});

    expect(result.total).toBe(1);
    expect(result.items).toEqual([
      {
        id: active.id,
        address: "8489 Somerset Road",
        city: "Pasadena",
        price: 884_000,
        beds: 3,
        baths: 2.5,
        sqft: 1_221,
        propertyType: "HOUSE",
        status: "ACTIVE",
        photoUrl: "https://picsum.photos/seed/a-1/1200/800",
        listedAt: new Date("2026-11-01T17:00:00Z"),
      },
    ]);
  });

  it("F1-AC1 pages results 20 at a time", async () => {
    const agent = await createAgent();
    for (let i = 0; i < 25; i++) {
      await createListing(agent.id, { address: `${i + 1} Paging Ave` });
    }

    const first = await findListings({});
    const second = await findListings({ page: "2" });

    expect(first.result.items).toHaveLength(20);
    expect(first.result.pageCount).toBe(2);
    expect(second.result.items).toHaveLength(5);
    expect(second.result.page).toBe(2);
  });

  it("F1-AC2 combines the filters from the URL params", async () => {
    const agent = await createAgent();
    const match = await createListing(agent.id, {
      city: "Irvine",
      beds: 4,
      propertyType: "CONDO",
    });
    await createListing(agent.id, { city: "Irvine", beds: 2 });
    await createListing(agent.id, { city: "Pasadena", beds: 4 });

    const { result, query } = await findListings({
      city: "irvine",
      minBeds: "3",
      type: "CONDO",
    });

    expect(query.filters).toEqual({
      city: "irvine",
      minBeds: 3,
      propertyType: "CONDO",
    });
    expect(result.items.map((l) => l.id)).toEqual([match.id]);
  });

  it("F1-AC2 offers the property types found in active listings", async () => {
    const agent = await createAgent();
    await createListing(agent.id, { propertyType: "TOWNHOUSE" });
    await createListing(agent.id, { propertyType: "CONDO" });
    await createListing(agent.id, { propertyType: "CONDO" });
    await createListing(agent.id, { propertyType: "LOFT", status: "SOLD" });

    const { propertyTypes } = await findListings({});

    expect(propertyTypes).toEqual(["CONDO", "TOWNHOUSE"]);
  });

  it("F1-AC5 ignores invalid params with warnings and still returns results", async () => {
    const agent = await createAgent();
    await createListing(agent.id, { city: "Irvine", price: 600_000 });

    const { result, query, warnings } = await findListings({
      city: "Irvine",
      minPrice: "900000",
      maxPrice: "100000",
      minBeds: "abc",
      minBaths: "-1",
      sort: "cheapest",
      page: "0",
    });

    expect(query).toEqual({
      filters: { city: "Irvine" },
      sort: "newest",
      page: 1,
    });
    expect(warnings).toHaveLength(5);
    expect(result.total).toBe(1);
  });
});

describe("getListingDetail (DAL)", () => {
  it("F1-AC6 returns every listing field, the photos in order and the listing agent", async () => {
    const agent = await createAgent();
    const listing = await createListing(agent.id, {
      address: "8489 Somerset Road",
      price: 884_000,
      baths: 2.5,
      photos: [
        "https://picsum.photos/seed/d-1/1200/800",
        "https://picsum.photos/seed/d-2/1200/800",
        "https://picsum.photos/seed/d-3/1200/800",
      ],
    });

    const detail = await getListingDetail(listing.id);

    expect(detail).toEqual({
      id: listing.id,
      address: "8489 Somerset Road",
      city: "Pasadena",
      zip: "91101",
      price: 884_000,
      beds: 3,
      baths: 2.5,
      sqft: 1_500,
      yearBuilt: 2000,
      propertyType: "HOUSE",
      description: "A fictional test home.",
      status: "ACTIVE",
      photos: [
        "https://picsum.photos/seed/d-1/1200/800",
        "https://picsum.photos/seed/d-2/1200/800",
        "https://picsum.photos/seed/d-3/1200/800",
      ],
      listedAt: new Date("2026-11-01T17:00:00Z"),
      agent: { name: "Avery Agent", phone: "555-0100" },
    });
  });

  it("F1-AC6 still shows a pending or sold listing, with its status", async () => {
    const agent = await createAgent();
    const listing = await createListing(agent.id, { status: "SOLD" });

    expect((await getListingDetail(listing.id))?.status).toBe("SOLD");
  });

  it("F1-AC6 returns null for an id that does not exist", async () => {
    expect(await getListingDetail("no-such-listing")).toBeNull();
    expect(await getListingDetail("x".repeat(500))).toBeNull();
  });
});
