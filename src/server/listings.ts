import "server-only";

import { cacheLife, cacheTag } from "next/cache";

import {
  type ListingQuery,
  type ListingSearchResult,
  type ListingSummary,
  searchListings,
} from "@/lib/domain/listing-search";
import { parseListingSearchParams } from "@/lib/validation/listing-search";
import type { RawSearchParams } from "@/lib/validation/search-params";
import { LISTING_ID_MAX_LENGTH } from "@/lib/validation/listings";
import { OPEN_STATUSES } from "@/lib/domain/call-list";
import {
  ForbiddenError,
  getCurrentUser,
  requireRole,
  UnauthenticatedError,
} from "@/server/auth";
import { db } from "@/server/db";

type FindListingsResult = {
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

  if (id.length === 0 || id.length > LISTING_ID_MAX_LENGTH) return null;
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

// ---------------------------------------------------------------------------
// F1-AC7 saved homes. Per user, so never cached (ADR-11): pages read these inside
// <Suspense>. Only a homebuyer saves, and only their own homes (A01).
// ---------------------------------------------------------------------------

/** What the Save button on a listing page should show. */
export type SavedState =
  | { status: "signed-out" }
  | { status: "not-buyer" }
  | { status: "buyer"; saved: boolean };

export async function getSavedState(listingId: string): Promise<SavedState> {
  const user = await getCurrentUser();
  if (user === null) return { status: "signed-out" };
  if (user.role !== "HOMEBUYER") return { status: "not-buyer" };
  const row = await db.savedListing.findUnique({
    where: { userId_listingId: { userId: user.id, listingId } },
    select: { listingId: true },
  });
  return { status: "buyer", saved: row !== null };
}

export type SaveListingResult =
  | { ok: true; saved: boolean }
  | { ok: false; reason: "UNAUTHENTICATED" | "FORBIDDEN" | "NOT_FOUND" };

/**
 * Saves or unsaves `listingId` for the signed-in homebuyer. Both are idempotent. A new
 * save also adds a SAVED_HOME entry to the timeline of each of the buyer's open leads
 * (F2-AC3), in the same transaction; saving again adds nothing.
 */
export async function setListingSaved(
  listingId: string,
  save: boolean,
): Promise<SaveListingResult> {
  let userId: string;
  try {
    userId = (await requireRole("HOMEBUYER")).id;
  } catch (error) {
    if (error instanceof UnauthenticatedError) {
      return { ok: false, reason: "UNAUTHENTICATED" };
    }
    if (error instanceof ForbiddenError) {
      return { ok: false, reason: "FORBIDDEN" };
    }
    throw error;
  }

  if (!save) {
    await db.savedListing.deleteMany({ where: { userId, listingId } });
    return { ok: true, saved: false };
  }

  const listing = await db.listing.findUnique({
    where: { id: listingId },
    select: { id: true, address: true },
  });
  if (listing === null) return { ok: false, reason: "NOT_FOUND" };

  const now = new Date();
  await db.$transaction(async (tx) => {
    const { count } = await tx.savedListing.createMany({
      data: [{ userId, listingId: listing.id, savedAt: now }],
      skipDuplicates: true,
    });
    if (count === 0) return; // Already saved.
    const body = `Saved ${listing.address}`;
    const leads = await tx.lead.findMany({
      where: { buyerId: userId, status: { in: [...OPEN_STATUSES] } },
      select: { id: true },
    });
    // One entry per lead and home (security review, PR 2 #1): unsave then save again
    // must not add another, or a script could flood the agent's timeline.
    const logged = await tx.leadActivity.findMany({
      where: {
        leadId: { in: leads.map((lead) => lead.id) },
        type: "SAVED_HOME",
        body,
      },
      select: { leadId: true },
    });
    const alreadyLogged = new Set(logged.map((entry) => entry.leadId));
    await tx.leadActivity.createMany({
      data: leads
        .filter((lead) => !alreadyLogged.has(lead.id))
        .map((lead) => ({
          leadId: lead.id,
          type: "SAVED_HOME" as const,
          body,
          createdAt: now,
        })),
    });
  });
  return { ok: true, saved: true };
}

/** /saved: the signed-in homebuyer's saved homes, newest first, as listing cards. */
export async function listSavedListings(): Promise<ListingSummary[]> {
  const user = await requireRole("HOMEBUYER");
  const rows = await db.savedListing.findMany({
    where: { userId: user.id },
    orderBy: { savedAt: "desc" },
    select: {
      listing: {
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
      },
    },
  });
  return rows.map(({ listing: { photos, ...listing } }) => ({
    ...listing,
    photoUrl: photos[0] ?? "",
  }));
}
