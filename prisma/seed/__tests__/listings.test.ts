import { describe, expect, it } from "vitest";

import { LISTING_STATUSES_SEED, loadSeedListings } from "../listings";

const listings = loadSeedListings();

describe("prisma/seed/listings.json (ADR-8)", () => {
  it("has 60 to 100 fictional listings", () => {
    expect(listings.length).toBeGreaterThanOrEqual(60);
    expect(listings.length).toBeLessThanOrEqual(100);
  });

  it("stores prices as positive whole dollars", () => {
    for (const listing of listings) {
      expect(Number.isInteger(listing.price)).toBe(true);
      expect(listing.price).toBeGreaterThan(0);
    }
  });

  it("has whole beds and sqft, and baths in half steps", () => {
    for (const listing of listings) {
      expect(Number.isInteger(listing.beds)).toBe(true);
      expect(Number.isInteger(listing.sqft)).toBe(true);
      expect(Number.isInteger(listing.baths * 2)).toBe(true);
      expect(listing.baths).toBeGreaterThanOrEqual(1);
    }
  });

  it("has a unique address for every listing", () => {
    const addresses = listings.map((l) => `${l.address}, ${l.city}`);
    expect(new Set(addresses).size).toBe(addresses.length);
  });

  it("gives every listing at least one https photo", () => {
    for (const listing of listings) {
      expect(listing.photos.length).toBeGreaterThan(0);
      for (const photo of listing.photos) {
        expect(photo.startsWith("https://")).toBe(true);
      }
    }
  });

  it("is mostly ACTIVE, so F1 search has plenty to show", () => {
    const active = listings.filter((l) => l.status === "ACTIVE").length;
    expect(active / listings.length).toBeGreaterThanOrEqual(0.75);
    for (const listing of listings) {
      expect(LISTING_STATUSES_SEED).toContain(listing.status);
    }
  });

  it("covers several cities and property types for the F1 filters", () => {
    expect(new Set(listings.map((l) => l.city)).size).toBeGreaterThanOrEqual(5);
    expect(
      new Set(listings.map((l) => l.propertyType)).size,
    ).toBeGreaterThanOrEqual(3);
  });

  it("rejects a file with a fractional price", () => {
    // Keep the full list, so only the price can make it fail (not the 60-listing minimum).
    const withFractionalPrice = listings.map((listing, index) =>
      index === 0 ? { ...listing, price: 500_000.5 } : listing,
    );
    expect(() => loadSeedListings(listings)).not.toThrow();
    expect(() => loadSeedListings(withFractionalPrice)).toThrow(/price/);
  });
});
