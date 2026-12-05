import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { ListingResults } from "@/components/listings/listing-results";
import type {
  ListingQuery,
  ListingSearchResult,
  ListingSummary,
} from "@/lib/domain/listing-search";

const LISTING: ListingSummary = {
  id: "listing-1",
  address: "8489 Somerset Road",
  city: "Pasadena",
  price: 884_000,
  beds: 3,
  baths: 2.5,
  sqft: 1_221,
  propertyType: "HOUSE",
  status: "ACTIVE",
  photoUrl: "https://picsum.photos/seed/closepath-1-1/1200/800",
  listedAt: new Date("2026-11-01T17:00:00Z"),
};

const QUERY: ListingQuery = { filters: {}, sort: "newest", page: 1 };

function result(overrides: Partial<ListingSearchResult> = {}) {
  return {
    items: [LISTING],
    total: 1,
    page: 1,
    pageCount: 1,
    pageSize: 20,
    isEmpty: false,
    ...overrides,
  } satisfies ListingSearchResult;
}

const render = (r: ListingSearchResult, query: ListingQuery = QUERY) =>
  renderToStaticMarkup(<ListingResults result={r} query={query} />);

describe("ListingResults", () => {
  it("F1-AC1 shows the photo, price, beds, baths, square feet and city of a listing", () => {
    const html = render(result());

    expect(html).toMatch(/<img[^>]*alt="Photo of 8489 Somerset Road"/);
    expect(html).toContain("$884,000");
    expect(html).toContain("3 beds");
    expect(html).toContain("2.5 baths");
    expect(html).toContain("1,221 sq ft");
    expect(html).toContain("Pasadena");
    expect(html).toContain('href="/listings/listing-1"');
  });

  it("F1-AC1 shows the result count and page position", () => {
    const html = render(result({ total: 45, page: 2, pageCount: 3 }), {
      ...QUERY,
      page: 2,
    });

    expect(html).toContain("45 homes");
    expect(html).toContain("Page 2 of 3");
  });

  it("F1-AC1 links to the previous and next pages", () => {
    const html = render(result({ total: 45, page: 2, pageCount: 3 }), {
      ...QUERY,
      page: 2,
    });

    expect(html).toMatch(/<a[^>]*href="\/listings"[^>]*>Previous/);
    expect(html).toMatch(/<a[^>]*href="\/listings\?page=3"[^>]*>Next/);
  });

  it("F1-AC1 has no previous link on the first page and no next link on the last", () => {
    const html = render(result({ total: 5, page: 1, pageCount: 1 }));

    expect(html).not.toMatch(/<a[^>]*>Previous/);
    expect(html).not.toMatch(/<a[^>]*>Next/);
  });

  it("F1-AC4 says nothing matched and offers Clear filters", () => {
    const empty = result({ items: [], total: 0, pageCount: 0, isEmpty: true });
    const html = render(empty, {
      filters: { city: "Nowhere", minBeds: 9 },
      sort: "price_asc",
      page: 1,
    });

    expect(html).toContain("No homes match your search.");
    expect(html).toMatch(/<a[^>]*href="\/listings"[^>]*>Clear filters<\/a>/);
    expect(html).not.toContain("<ul");
  });

  it("F1-AC4 shows no empty message when there are results", () => {
    const html = render(result());

    expect(html).not.toContain("No homes match your search.");
    expect(html).not.toContain("Clear filters");
  });
});
