import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { LeadFilters } from "@/components/leads/lead-filters";

/** The id of the control a visible label points at, or undefined. */
function labelledControl(html: string, label: string): string | undefined {
  return html.match(
    new RegExp(`<label[^>]*for="([^"]+)"[^>]*>${label}</label>`),
  )?.[1];
}

describe("LeadFilters", () => {
  it("F2-AC2 is a GET form to /agent/leads, so the filters live in the URL", () => {
    const html = renderToStaticMarkup(<LeadFilters search={{}} />);

    expect(html).toMatch(/<form[^>]*action="\/agent\/leads"/);
    expect(html).toMatch(/<form[^>]*method="get"/);
    expect(html).toMatch(/<button[^>]*type="submit"[^>]*>Apply<\/button>/);
  });

  it("F2-AC2 has a labeled status filter with every status and All", () => {
    const html = renderToStaticMarkup(<LeadFilters search={{}} />);
    const id = labelledControl(html, "Status");

    expect(id).toBeDefined();
    expect(html).toMatch(
      new RegExp(`<select[^>]*id="${id}"[^>]*name="status"`),
    );
    expect(html).toContain('<option value="">All statuses</option>');
    for (const [value, label] of [
      ["NEW", "New"],
      ["CONTACTED", "Contacted"],
      ["SHOWING", "Showing"],
      ["UNDER_CONTRACT", "Under Contract"],
      ["CLOSED", "Closed"],
      ["LOST", "Lost"],
    ]) {
      expect(html).toContain(`<option value="${value}">${label}</option>`);
    }
  });

  it("F2-AC2 has a labeled search field for name or email", () => {
    const html = renderToStaticMarkup(<LeadFilters search={{}} />);
    const id = labelledControl(html, "Search name or email");

    expect(id).toBeDefined();
    expect(html).toMatch(new RegExp(`id="${id}"[^>]*name="q"`));
    // Check the q input's own tag, in any attribute order.
    const searchInput = html.match(/<input[^>]*\sname="q"[^>]*>/)?.[0] ?? "";
    expect(searchInput).toMatch(/\smaxlength="100"/i);
  });

  it("F2-AC2 fills the fields from the current search", () => {
    const html = renderToStaticMarkup(
      <LeadFilters search={{ status: "SHOWING", q: "rosa" }} />,
    );

    expect(html).toContain(
      '<option value="SHOWING" selected="">Showing</option>',
    );
    expect(html).toMatch(/name="q"[^>]*value="rosa"/);
  });
});
