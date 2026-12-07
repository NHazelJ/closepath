import type { ListingQuery } from "@/lib/domain/listing-search";

/**
 * The /listings URL for a query (F1-AC2: filters live in the URL). Param names
 * match parseListingSearchParams. Defaults (newest, page 1) are left out.
 */
export function listingsHref(query: ListingQuery, page = query.page): string {
  const { city, minPrice, maxPrice, minBeds, minBaths, propertyType } =
    query.filters;
  const entries: [string, string | number | undefined][] = [
    ["city", city],
    ["minPrice", minPrice],
    ["maxPrice", maxPrice],
    ["minBeds", minBeds],
    ["minBaths", minBaths],
    ["type", propertyType],
    ["sort", query.sort === "newest" ? undefined : query.sort],
    ["page", page > 1 ? page : undefined],
  ];
  const params = new URLSearchParams();
  for (const [key, value] of entries) {
    if (value !== undefined) params.set(key, String(value));
  }
  const search = params.toString();
  return search ? `/listings?${search}` : "/listings";
}
