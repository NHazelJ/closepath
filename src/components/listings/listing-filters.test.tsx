import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { ListingFilters } from "@/components/listings/listing-filters";
import type { ListingQuery } from "@/lib/domain/listing-search";

const PROPERTY_TYPES = ["CONDO", "HOUSE", "MULTI_FAMILY"];

const render = (query: ListingQuery) =>
  renderToStaticMarkup(
    <ListingFilters query={query} propertyTypes={PROPERTY_TYPES} />,
  );

const EMPTY: ListingQuery = { filters: {}, sort: "newest", page: 1 };

/** The id of the control a visible label points at, or undefined. */
function labelledControl(html: string, label: string): string | undefined {
  const match = html.match(
    new RegExp(`<label[^>]*for="([^"]+)"[^>]*>${label}</label>`),
  );
  return match?.[1];
}

describe("ListingFilters", () => {
  it("F1-AC2 is a GET form to /listings, so the filters end up in the URL", () => {
    const html = render(EMPTY);

    expect(html).toMatch(/<form[^>]*action="\/listings"/);
    expect(html).toMatch(/<form[^>]*method="get"/);
    expect(html).toMatch(/<button[^>]*type="submit"[^>]*>Search<\/button>/);
  });

  it.each([
    ["City", "city"],
    ["Min price", "minPrice"],
    ["Max price", "maxPrice"],
    ["Min beds", "minBeds"],
    ["Min baths", "minBaths"],
    ["Property type", "type"],
  ])("F1-AC2 has a labeled %s field named %s", (label, name) => {
    const html = render(EMPTY);
    const id = labelledControl(html, label);

    expect(id).toBeDefined();
    expect(html).toMatch(new RegExp(`id="${id}"[^>]*name="${name}"`));
  });

  it("F1-AC2 offers the property types from the data, plus Any", () => {
    const html = render(EMPTY);

    expect(html).toContain('<option value="">Any</option>');
    expect(html).toContain('<option value="CONDO">Condo</option>');
    expect(html).toContain('<option value="HOUSE">House</option>');
    expect(html).toContain(
      '<option value="MULTI_FAMILY">Multi-family</option>',
    );
  });

  it("F1-AC2 fills the fields from the current search", () => {
    const html = render({
      filters: {
        city: "Irvine",
        minPrice: 300_000,
        maxPrice: 900_000,
        minBeds: 3,
        minBaths: 1.5,
        propertyType: "CONDO",
      },
      sort: "newest",
      page: 1,
    });

    expect(html).toMatch(/name="city"[^>]*value="Irvine"/);
    expect(html).toMatch(/name="minPrice"[^>]*value="300000"/);
    expect(html).toMatch(/name="maxPrice"[^>]*value="900000"/);
    expect(html).toMatch(/name="minBeds"[^>]*value="3"/);
    expect(html).toMatch(/name="minBaths"[^>]*value="1.5"/);
    expect(html).toMatch(/<option value="CONDO" selected="">Condo<\/option>/);
  });

  it("F1-AC3 has a labeled sort field with newest and both price orders", () => {
    const html = render(EMPTY);
    const id = labelledControl(html, "Sort by");

    expect(id).toBeDefined();
    expect(html).toMatch(new RegExp(`<select[^>]*id="${id}"[^>]*name="sort"`));
    expect(html).toContain('<option value="newest">Newest</option>');
    expect(html).toContain(
      '<option value="price_asc">Price (low to high)</option>',
    );
    expect(html).toContain(
      '<option value="price_desc">Price (high to low)</option>',
    );
  });

  it("F1-AC3 selects the current sort order", () => {
    const html = render({ ...EMPTY, sort: "price_desc" });

    expect(html).toMatch(
      /<option value="price_desc" selected="">Price \(high to low\)<\/option>/,
    );
  });
});
