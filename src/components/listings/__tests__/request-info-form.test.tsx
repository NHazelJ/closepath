import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import {
  RequestInfoFormView,
  type RequestInfoFormViewProps,
} from "@/components/listings/request-info-form";

function render(overrides: Partial<RequestInfoFormViewProps> = {}): string {
  return renderToStaticMarkup(
    <RequestInfoFormView
      listingId="listing-1"
      state={null}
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

describe("RequestInfoFormView", () => {
  it("F1-AC8 is an enabled form that carries the listing id", () => {
    const html = render();

    expect(html).toMatch(/<h2[^>]*>Request info<\/h2>/);
    expect(html).not.toMatch(/disabled=""/);
    expect(tagWith(html, "name", "listingId")).toContain('type="hidden"');
    expect(tagWith(html, "name", "listingId")).toContain('value="listing-1"');
    expect(html).toMatch(/<button[^>]*type="submit"[^>]*>Send<\/button>/);
  });

  it("F1-AC8 has labeled name, email, optional phone and message fields with limits", () => {
    const html = render();

    for (const [id, label] of [
      ["request-info-name", "Name"],
      ["request-info-email", "Email"],
      ["request-info-phone", "Phone \\(optional\\)"],
      ["request-info-message", "Message"],
    ]) {
      expect(html).toMatch(
        new RegExp(`<label[^>]*for="${id}"[^>]*>${label}</label>`),
      );
    }
    expect(tagWith(html, "id", "request-info-name")).toMatch(
      /maxlength="100"/i,
    );
    expect(tagWith(html, "id", "request-info-phone")).toMatch(
      /maxlength="30"/i,
    );
    expect(tagWith(html, "id", "request-info-phone")).not.toContain("required");
    expect(tagWith(html, "id", "request-info-message")).toMatch(/^<textarea/);
    expect(tagWith(html, "id", "request-info-message")).toMatch(
      /maxlength="2000"/i,
    );
  });

  it("F1-AC8 shows each field's error inline, tied to its field", () => {
    const html = render({
      state: {
        ok: false,
        error: "Check the highlighted fields.",
        fieldErrors: { email: ["Enter a valid email address."] },
        values: { name: "Quinn", email: "nope", phone: "", message: "Hi" },
      },
    });
    const email = tagWith(html, "id", "request-info-email");

    expect(email).toContain('aria-invalid="true"');
    expect(email).toContain('aria-describedby="request-info-email-error"');
    expect(html).toMatch(
      /<p[^>]*id="request-info-email-error"[^>]*>Enter a valid email address\.<\/p>/,
    );
    expect(tagWith(html, "id", "request-info-name")).not.toContain(
      'aria-invalid="true"',
    );
    expect(html).toMatch(/role="alert"[^>]*>Check the highlighted fields\./);
  });

  it("F1-AC8 shows what the visitor typed again after an error", () => {
    const html = render({
      state: {
        ok: false,
        error: "Check the highlighted fields.",
        fieldErrors: { email: ["Enter a valid email address."] },
        values: {
          name: "Quinn",
          email: "nope",
          phone: "555",
          message: "Is it sunny?",
        },
      },
    });

    expect(tagWith(html, "id", "request-info-name")).toContain('value="Quinn"');
    expect(tagWith(html, "id", "request-info-email")).toContain('value="nope"');
    expect(html).toMatch(/<textarea[^>]*>Is it sunny\?<\/textarea>/);
  });

  it("F1-AC8 shows a confirmation instead of the form after sending", () => {
    const html = render({ state: { ok: true, data: { merged: false } } });

    expect(html).not.toMatch(/<form/);
    expect(html).toMatch(/role="status"/);
    expect(html).toContain("Thanks, your message was sent.");
  });

  it("F1-AC9 shows the same confirmation when the request was merged, so it reveals nothing", () => {
    expect(render({ state: { ok: true, data: { merged: true } } })).toBe(
      render({ state: { ok: true, data: { merged: false } } }),
    );
  });

  it("F1-AC8 disables the button while sending", () => {
    const html = render({ pending: true });

    expect(html).toMatch(
      /<button[^>]*type="submit"[^>]*disabled=""[^>]*>Sending…<\/button>/,
    );
  });

  it("F1-AC10 shows typed HTML as plain text", () => {
    const html = render({
      state: {
        ok: false,
        error: "Check the highlighted fields.",
        fieldErrors: { name: ["Enter your name."] },
        values: {
          name: "",
          email: "a@example.com",
          phone: "",
          message: "<script>alert(1)</script>",
        },
      },
    });

    expect(html).not.toContain("<script>alert(1)</script>");
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
  });
});
