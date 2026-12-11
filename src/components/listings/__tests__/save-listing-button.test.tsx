import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import {
  SaveListingButtonView,
  type SaveListingButtonViewProps,
} from "@/components/listings/save-listing-button";

function render(overrides: Partial<SaveListingButtonViewProps> = {}): string {
  return renderToStaticMarkup(
    <SaveListingButtonView
      listingId="listing-1"
      saved={false}
      result={null}
      pending={false}
      action={() => {}}
      {...overrides}
    />,
  );
}

/** The opening tag of the element whose `attr` is `value`. */
function tagWith(html: string, attr: string, value: string): string {
  return (
    html.match(new RegExp(`<[a-z]+[^>]*\\s${attr}="${value}"[^>]*>`))?.[0] ?? ""
  );
}

describe("SaveListingButtonView", () => {
  it("F1-AC7 an unsaved home has a Save button that saves it", () => {
    const html = render();

    expect(tagWith(html, "name", "listingId")).toContain('value="listing-1"');
    expect(tagWith(html, "name", "save")).toContain('value="true"');
    expect(html).toMatch(
      /<button[^>]*type="submit"[^>]*aria-pressed="false"[^>]*>Save<\/button>/,
    );
  });

  it("F1-AC7 a saved home shows Saved, and pressing it unsaves", () => {
    const html = render({ saved: true });

    expect(tagWith(html, "name", "save")).toContain('value="false"');
    expect(html).toMatch(
      /<button[^>]*type="submit"[^>]*aria-pressed="true"[^>]*>Saved<\/button>/,
    );
  });

  it("F1-AC7 the button is disabled while saving", () => {
    expect(render({ pending: true })).toMatch(
      /<button[^>]*disabled=""[^>]*>Saving…<\/button>/,
    );
  });

  it("F1-AC7 shows an error from the action as plain text", () => {
    const html = render({
      result: { ok: false, error: "Only homebuyers can save homes." },
    });

    expect(html).toMatch(/role="alert"[^>]*>Only homebuyers can save homes\./);
  });
});
