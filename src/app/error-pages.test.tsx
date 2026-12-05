import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import AppError from "@/app/error";
import GlobalError from "@/app/global-error";
import NotFound from "@/app/not-found";

/** A server error as the boundary gets it: a message, a stack and a digest. */
function serverError() {
  const error = new Error("connect ECONNREFUSED postgres://closepath:secret");
  return Object.assign(error, { digest: "1234567890" });
}

const noop = () => {};

describe("app-wide error page (A10, #12)", () => {
  const error = serverError();
  const html = renderToStaticMarkup(<AppError error={error} retry={noop} />);

  it("#12 shows a friendly message and a Try again button", () => {
    expect(html).toMatch(/<h1[^>]*>Something went wrong<\/h1>/);
    expect(html).toMatch(/<button[^>]*type="button"[^>]*>Try again<\/button>/);
  });

  it("#12 never shows the error message or the stack trace", () => {
    expect(html).not.toContain("ECONNREFUSED");
    expect(html).not.toContain("secret");
    expect(html).not.toContain("at ");
  });

  it("#12 shows the digest, so a report can be matched to the server log", () => {
    expect(html).toContain("1234567890");
  });

  it("#12 still renders when the thrown value is not an Error", () => {
    const other = renderToStaticMarkup(<AppError error="boom" retry={noop} />);
    expect(other).toContain("Something went wrong");
    expect(other).not.toContain("boom");
  });
});

describe("global error page (#12)", () => {
  const html = renderToStaticMarkup(
    <GlobalError error={serverError()} retry={noop} />,
  );

  it("#12 renders its own html and body, because it replaces the root layout", () => {
    expect(html).toMatch(/^<html[^>]*lang="en"/);
    expect(html).toContain("<body");
  });

  it("#12 shows a friendly message and never the error details", () => {
    expect(html).toContain("Something went wrong");
    expect(html).not.toContain("ECONNREFUSED");
    expect(html).not.toContain("secret");
  });
});

describe("app-wide not-found page (#12)", () => {
  const html = renderToStaticMarkup(<NotFound />);

  it("#12 says the page was not found and links home and to the listings", () => {
    expect(html).toMatch(/<h1[^>]*>Page not found<\/h1>/);
    expect(html).toContain('href="/"');
    expect(html).toContain('href="/listings"');
  });
});
