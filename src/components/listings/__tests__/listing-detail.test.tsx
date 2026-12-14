import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { ListingDetailView } from "@/components/listings/listing-detail";
import { RequestInfoFormView } from "@/components/listings/request-info-form";
import type { ListingDetail } from "@/server/listings";

const DETAIL: ListingDetail = {
  id: "listing-1",
  address: "8489 Somerset Road",
  city: "Pasadena",
  zip: "91101",
  price: 884_000,
  beds: 3,
  baths: 2.5,
  sqft: 1_221,
  yearBuilt: 2008,
  propertyType: "MULTI_FAMILY",
  description: "A 3-bedroom home with a covered patio.",
  status: "PENDING",
  photos: [
    "https://picsum.photos/seed/closepath-1-1/1200/800",
    "https://picsum.photos/seed/closepath-1-2/1200/800",
  ],
  // 17:00 UTC is 9:00 on Nov 1 in Los Angeles.
  listedAt: new Date("2026-11-01T17:00:00Z"),
  agent: { name: "Avery Agent", phone: "555-0100" },
};

// The page passes in the wired-up form; the view only places it.
const html = renderToStaticMarkup(
  <ListingDetailView
    listing={DETAIL}
    requestInfoForm={
      <RequestInfoFormView
        listingId={DETAIL.id}
        state={null}
        pending={false}
        action={() => {}}
      />
    }
  />,
);

/** The id of the control a visible label points at, or undefined. */
function labelledControl(label: string): string | undefined {
  const match = html.match(
    new RegExp(`<label[^>]*for="([^"]+)"[^>]*>${label}</label>`),
  );
  return match?.[1];
}

describe("ListingDetailView", () => {
  it("F1-AC6 shows every listing field", () => {
    expect(html).toMatch(/<h1[^>]*>8489 Somerset Road<\/h1>/);
    expect(html).toContain("Pasadena, 91101");
    expect(html).toContain("$884,000");
    expect(html).toContain("3 beds");
    expect(html).toContain("2.5 baths");
    expect(html).toContain("1,221 sq ft");
    expect(html).toContain("Built in 2008");
    expect(html).toContain("Multi-family");
    expect(html).toContain("Pending");
    expect(html).toContain("Listed Nov 1, 2026");
    expect(html).toContain("A 3-bedroom home with a covered patio.");
  });

  it("F1-AC6 shows every photo with alt text", () => {
    expect(html).toMatch(/<img[^>]*alt="Photo 1 of 2 of 8489 Somerset Road"/);
    expect(html).toMatch(/<img[^>]*alt="Photo 2 of 2 of 8489 Somerset Road"/);
  });

  it("F1-AC6 shows the listing agent", () => {
    expect(html).toContain("Avery Agent");
    expect(html).toContain('href="tel:555-0100"');
  });

  it("F1-AC6 has a Request info form with labeled name, email, phone and message", () => {
    expect(html).toMatch(/<h2[^>]*>Request info<\/h2>/);
    for (const label of ["Name", "Email", "Phone \\(optional\\)", "Message"]) {
      expect(labelledControl(label), label).toBeDefined();
    }
  });

  it("F1-AC6 has a Request a showing button that does nothing yet", () => {
    expect(html).toMatch(
      /<button[^>]*type="button"[^>]*disabled=""[^>]*>Request a showing<\/button>/,
    );
  });
});
