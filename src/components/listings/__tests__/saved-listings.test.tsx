import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import {
  SaveSignInLink,
  SavedListingsView,
} from "@/components/listings/saved-listings";
import type { ListingSummary } from "@/lib/domain/listing-search";

const HOME: ListingSummary = {
  id: "listing-1",
  address: "12 Oak Lane",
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

describe("SavedListingsView", () => {
  it("F1-AC7 lists each saved home as a card linking to its page", () => {
    const html = renderToStaticMarkup(<SavedListingsView listings={[HOME]} />);

    expect(html).toContain('href="/listings/listing-1"');
    expect(html).toContain("12 Oak Lane");
    expect(html).toContain("$884,000");
    expect(html).toMatch(/1 saved home/);
  });

  it("F1-AC7 says when nothing is saved and links to search", () => {
    const html = renderToStaticMarkup(<SavedListingsView listings={[]} />);

    expect(html).toContain("You haven&#x27;t saved any homes yet.");
    expect(html).toMatch(/<a[^>]*href="\/listings"[^>]*>Search homes<\/a>/);
  });
});

describe("SaveSignInLink", () => {
  it("F1-AC7 sends a visitor to sign in and back to the listing", () => {
    const html = renderToStaticMarkup(<SaveSignInLink listingId="listing-1" />);

    expect(html).toMatch(
      /<a[^>]*href="\/sign-in\?redirectTo=%2Flistings%2Flisting-1"[^>]*>Save<\/a>/,
    );
  });
});
