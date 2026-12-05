import { describe, expect, it } from "vitest";

import type { ListingQuery } from "@/lib/domain/listing-search";
import { listingsHref } from "@/lib/utils/listing-search-url";
import { parseListingSearchParams } from "@/lib/validation/listing-search";

const OPTIONS = { propertyTypes: ["HOUSE", "CONDO"] };

/** Parses the query string of a /listings href the way the page does. */
function parseHref(href: string) {
  const params = new URL(href, "https://closepath.test").searchParams;
  return parseListingSearchParams(Object.fromEntries(params), OPTIONS);
}

describe("listingsHref", () => {
  it("F1-AC2 puts every filter in the URL, so the page reads the same search back", () => {
    const query: ListingQuery = {
      filters: {
        city: "San Jose",
        minPrice: 300_000,
        maxPrice: 900_000,
        minBeds: 3,
        minBaths: 1.5,
        propertyType: "CONDO",
      },
      sort: "newest",
      page: 2,
    };

    const href = listingsHref(query);

    expect(href.startsWith("/listings?")).toBe(true);
    expect(parseHref(href)).toEqual({ query, warnings: [] });
  });

  it("F1-AC2 keeps the filters when it links to another page", () => {
    const query: ListingQuery = {
      filters: { city: "Irvine" },
      sort: "newest",
      page: 1,
    };

    expect(listingsHref(query, 3)).toBe("/listings?city=Irvine&page=3");
  });

  it("F1-AC2 is plain /listings when nothing is set", () => {
    expect(listingsHref({ filters: {}, sort: "newest", page: 1 })).toBe(
      "/listings",
    );
  });

  it("F1-AC3 keeps a non-default sort order in the URL", () => {
    const query: ListingQuery = {
      filters: { city: "Irvine" },
      sort: "price_asc",
      page: 1,
    };

    expect(listingsHref(query, 2)).toBe(
      "/listings?city=Irvine&sort=price_asc&page=2",
    );
  });
});
