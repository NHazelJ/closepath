import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import Home from "@/app/page";

describe("home page (issue #29)", () => {
  const html = renderToStaticMarkup(<Home />);

  it("#29 shows a heading containing ClosePath", () => {
    expect(html).toMatch(/<h1[^>]*>[^<]*ClosePath[^<]*<\/h1>/);
  });

  it("#29 describes the brokerage app", () => {
    expect(html).toMatch(/brokerage/i);
  });

  it("#29 no longer shows the Next.js starter text or logo", () => {
    expect(html).not.toContain("To get started, edit the");
    expect(html).not.toContain("Next.js logo");
    expect(html).not.toContain("next.svg");
  });
});
