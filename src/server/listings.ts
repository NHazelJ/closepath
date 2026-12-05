import "server-only";

import type {
  ListingQuery,
  ListingSearchResult,
} from "@/lib/domain/listing-search";
import type { RawSearchParams } from "@/lib/validation/listing-search";

export type FindListingsResult = {
  result: ListingSearchResult;
  query: ListingQuery;
  warnings: string[];
  propertyTypes: string[];
};

/** Stub (red): F1-AC1 search over active listings. */
export async function findListings(
  raw: RawSearchParams,
): Promise<FindListingsResult> {
  void raw;
  return {
    result: {
      items: [],
      total: 0,
      page: 1,
      pageCount: 0,
      pageSize: 20,
      isEmpty: true,
    },
    query: { filters: {}, sort: "newest", page: 1 },
    warnings: [],
    propertyTypes: [],
  };
}
