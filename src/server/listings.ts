import "server-only";

import { cacheLife, cacheTag } from "next/cache";

import { db } from "@/server/db";
import {
  type ListingQuery,
  type ListingSearchResult,
  type ListingSummary,
  searchListings,
} from "@/lib/domain/listing-search";
import {
  parseListingSearchParams,
  type RawSearchParams,
} from "@/lib/validation/listing-search";

export type FindListingsResult = {
  result: ListingSearchResult;
  query: ListingQuery;
  warnings: string[];
  propertyTypes: string[];
};

/**
 * Every active listing, reduced to the card fields. Public data, so it is shared
 * in the "listings" cache (ADR-11). The demo set is small (about 80 homes), so the
 * pure search in src/lib/domain filters, sorts and pages it in memory.
 */
async function getActiveListingSummaries(): Promise<ListingSummary[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("listings");

  const rows = await db.listing.findMany({
    where: { status: "ACTIVE" },
    select: {
      id: true,
      address: true,
      city: true,
      price: true,
      beds: true,
      baths: true,
      sqft: true,
      propertyType: true,
      status: true,
      photos: true,
      listedAt: true,
    },
  });
  return rows.map(({ photos, ...row }) => ({
    ...row,
    photoUrl: photos[0] ?? "",
  }));
}

/**
 * Public listing search (F1-AC1 to F1-AC5): parses the URL params, then filters,
 * sorts and pages the active listings. Invalid params come back as warnings.
 */
export async function findListings(
  raw: RawSearchParams,
): Promise<FindListingsResult> {
  const listings = await getActiveListingSummaries();
  const propertyTypes = [
    ...new Set(listings.map((l) => l.propertyType)),
  ].sort();
  const { query, warnings } = parseListingSearchParams(raw, { propertyTypes });
  return {
    result: searchListings(listings, query),
    query,
    warnings,
    propertyTypes,
  };
}

export type ListingDetail = {
  id: string;
  address: string;
  city: string;
  zip: string;
  price: number;
  beds: number;
  baths: number;
  sqft: number;
  yearBuilt: number;
  propertyType: string;
  description: string;
  status: ListingSummary["status"];
  photos: string[];
  listedAt: Date;
  agent: { name: string; phone: string };
};

// Longer than any id Prisma generates: skip the query for junk ids.
const MAX_ID_LENGTH = 64;

/**
 * One listing with its photos and listing agent, for /listings/[id] (F1-AC6).
 * Any status is shown (a pending or sold home can still be shared). Public data,
 * cached under "listings". Selects only the agent's name and work phone.
 */
export async function getListingDetail(
  id: string,
): Promise<ListingDetail | null> {
  "use cache";
  cacheLife("hours");
  cacheTag("listings");

  if (id.length === 0 || id.length > MAX_ID_LENGTH) return null;
  const row = await db.listing.findUnique({
    where: { id },
    select: {
      id: true,
      address: true,
      city: true,
      zip: true,
      price: true,
      beds: true,
      baths: true,
      sqft: true,
      yearBuilt: true,
      propertyType: true,
      description: true,
      status: true,
      photos: true,
      listedAt: true,
      agent: { select: { phone: true, user: { select: { name: true } } } },
    },
  });
  if (row === null) return null;
  const { agent, ...listing } = row;
  return { ...listing, agent: { name: agent.user.name, phone: agent.phone } };
}
