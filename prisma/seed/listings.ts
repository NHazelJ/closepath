/**
 * Loads and validates prisma/seed/listings.json (ADR-8). The JSON is generated once by
 * `npm run db:listings` (generate-listings.ts) and committed, so every seed is identical.
 */
import { z } from "zod";

import rawListings from "./listings.json";

/** faker's seed for both seed scripts, so every run makes the same data (ADR-8). */
export const FAKER_SEED = 6983;

export const LISTING_STATUSES_SEED = ["ACTIVE", "PENDING", "SOLD"] as const;
export const PROPERTY_TYPES_SEED = [
  "HOUSE",
  "CONDO",
  "TOWNHOUSE",
  "MULTI_FAMILY",
] as const;

const seedListingSchema = z.object({
  address: z.string().min(1),
  city: z.string().min(1),
  zip: z.string().regex(/^\d{5}$/),
  price: z.number().int().positive(),
  beds: z.number().int().min(0),
  baths: z.number().min(1).multipleOf(0.5),
  sqft: z.number().int().positive(),
  yearBuilt: z.number().int().min(1850).max(2026),
  propertyType: z.enum(PROPERTY_TYPES_SEED),
  description: z.string().min(1),
  status: z.enum(LISTING_STATUSES_SEED),
  photos: z.array(z.url({ protocol: /^https$/ })).min(1),
  listedAt: z.iso.datetime(),
});

export type SeedListing = z.infer<typeof seedListingSchema>;

export const seedListingsSchema = z.array(seedListingSchema).min(60).max(100);

/** Parses the committed listings (or `raw`, for tests). Throws on any invalid listing. */
export function loadSeedListings(raw: unknown = rawListings): SeedListing[] {
  return seedListingsSchema.parse(raw);
}
