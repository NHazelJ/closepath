import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { SearchWarnings } from "@/components/listings/search-warnings";

describe("SearchWarnings", () => {
  it("F1-AC5 explains each ignored filter in a status message", () => {
    const html = renderToStaticMarkup(
      <SearchWarnings
        warnings={[
          "Min beds must be a whole number of 0 or more, so it was ignored.",
          "Unknown sort order, so results are sorted by newest.",
        ]}
      />,
    );

    expect(html).toMatch(/role="status"/);
    expect(html).toContain(
      "<li>Min beds must be a whole number of 0 or more, so it was ignored.</li>",
    );
    expect(html).toContain(
      "<li>Unknown sort order, so results are sorted by newest.</li>",
    );
  });

  it("F1-AC5 shows the message as plain text, so markup in it never runs", () => {
    const html = renderToStaticMarkup(
      <SearchWarnings warnings={["<script>alert(1)</script>"]} />,
    );

    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
  });

  it("F1-AC5 renders nothing when every filter was valid", () => {
    expect(renderToStaticMarkup(<SearchWarnings warnings={[]} />)).toBe("");
  });
});
