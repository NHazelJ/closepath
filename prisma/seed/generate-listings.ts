/**
 * Generates prisma/seed/listings.json: 80 fictional listings (ADR-8).
 * Run once with `npm run db:listings` and commit the output. The faker seed and the
 * reference date are fixed, so a rerun gives the same file.
 *
 * Addresses are made up by faker; the cities are real places so the F1 city filter
 * reads naturally. Photos are placeholder images (picsum.photos), not real homes.
 */
import { writeFileSync } from "node:fs";
import { join } from "node:path";

import { faker } from "@faker-js/faker";

import { DAY_MS } from "@/lib/domain/brokerage-time";

import {
  FAKER_SEED,
  PROPERTY_TYPES_SEED,
  type SeedListing,
  seedListingsSchema,
} from "./listings";

const LISTING_COUNT = 80;
/** Listings are dated up to 90 days before this fixed day, so the file never changes. */
const REFERENCE_DATE = new Date("2026-11-15T17:00:00.000Z");

/** City, a real zip in it, and a rough price per square foot in whole dollars. */
const CITIES = [
  { city: "Pasadena", zip: "91101", pricePerSqft: 780 },
  { city: "Glendale", zip: "91203", pricePerSqft: 720 },
  { city: "Burbank", zip: "91502", pricePerSqft: 740 },
  { city: "Long Beach", zip: "90802", pricePerSqft: 610 },
  { city: "Torrance", zip: "90501", pricePerSqft: 650 },
  { city: "Santa Monica", zip: "90401", pricePerSqft: 1150 },
  { city: "Irvine", zip: "92602", pricePerSqft: 830 },
  { city: "Anaheim", zip: "92805", pricePerSqft: 560 },
] as const;

const SIZE_BY_TYPE: Record<
  (typeof PROPERTY_TYPES_SEED)[number],
  { beds: [number, number]; sqft: [number, number] }
> = {
  HOUSE: { beds: [2, 5], sqft: [1100, 3600] },
  CONDO: { beds: [1, 3], sqft: [550, 1600] },
  TOWNHOUSE: { beds: [2, 4], sqft: [1000, 2200] },
  MULTI_FAMILY: { beds: [4, 8], sqft: [2000, 4800] },
};

const FEATURES = [
  "an updated kitchen with quartz counters",
  "hardwood floors throughout",
  "a private backyard with mature trees",
  "a two-car garage",
  "an open floor plan with lots of natural light",
  "new dual-pane windows",
  "a primary suite with a walk-in closet",
  "solar panels that keep energy bills low",
  "a covered patio for outdoor dining",
  "in-unit laundry",
] as const;

function makeListing(index: number): SeedListing {
  const place = faker.helpers.arrayElement(CITIES);
  const propertyType = faker.helpers.weightedArrayElement([
    { value: "HOUSE" as const, weight: 5 },
    { value: "CONDO" as const, weight: 3 },
    { value: "TOWNHOUSE" as const, weight: 2 },
    { value: "MULTI_FAMILY" as const, weight: 1 },
  ]);
  const size = SIZE_BY_TYPE[propertyType];
  const beds = faker.number.int({ min: size.beds[0], max: size.beds[1] });
  const baths = Math.max(
    1,
    faker.number.int({ min: Math.max(2, beds * 2 - 2), max: beds * 2 }) / 2,
  );
  const sqft = faker.number.int({ min: size.sqft[0], max: size.sqft[1] });
  // Whole dollars, rounded to the nearest $1,000 like a real list price.
  const price =
    Math.round(
      (sqft *
        place.pricePerSqft *
        faker.number.float({ min: 0.85, max: 1.2 })) /
        1000,
    ) * 1000;
  const status = faker.helpers.weightedArrayElement([
    { value: "ACTIVE" as const, weight: 17 },
    { value: "PENDING" as const, weight: 2 },
    { value: "SOLD" as const, weight: 1 },
  ]);
  const [first, second] = faker.helpers.arrayElements(FEATURES, 2);
  const photoCount = faker.number.int({ min: 3, max: 5 });

  return {
    address: faker.location.streetAddress(),
    city: place.city,
    zip: place.zip,
    price,
    beds,
    baths,
    sqft,
    yearBuilt: faker.number.int({ min: 1925, max: 2024 }),
    propertyType,
    description: `A ${beds}-bedroom ${propertyType.toLowerCase().replace("_", "-")} in ${place.city} with ${first} and ${second}.`,
    status,
    photos: Array.from(
      { length: photoCount },
      (_, photo) =>
        `https://picsum.photos/seed/closepath-${index + 1}-${photo + 1}/1200/800`,
    ),
    listedAt: new Date(
      REFERENCE_DATE.getTime() - faker.number.int({ min: 0, max: 90 }) * DAY_MS,
    ).toISOString(),
  };
}

function generate(): SeedListing[] {
  faker.seed(FAKER_SEED);
  const listings: SeedListing[] = [];
  const seen = new Set<string>();
  while (listings.length < LISTING_COUNT) {
    const listing = makeListing(listings.length);
    const key = `${listing.address}, ${listing.city}`;
    if (!seen.has(key)) {
      seen.add(key);
      listings.push(listing);
    }
  }
  return seedListingsSchema.parse(listings);
}

const outFile = join(process.cwd(), "prisma", "seed", "listings.json");
writeFileSync(outFile, `${JSON.stringify(generate(), null, 2)}\n`);
console.log(`Wrote ${LISTING_COUNT} listings to ${outFile}`);
