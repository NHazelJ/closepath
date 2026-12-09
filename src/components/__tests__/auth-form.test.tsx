import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { AuthFormView, type AuthFormViewProps } from "@/components/auth-form";

function render(overrides: Partial<AuthFormViewProps> = {}): string {
  return renderToStaticMarkup(
    <AuthFormView
      mode="sign-in"
      state={null}
      pending={false}
      redirectTo="/saved"
      formAction={() => {}}
      {...overrides}
    />,
  );
}

/** The opening tag of the element whose `attr` is `value`, e.g. `<input id="email" ...>`. */
function tagWith(html: string, attr: string, value: string): string {
  const match = html.match(
    new RegExp(`<[a-z]+[^>]*\\s${attr}="${value}"[^>]*>`),
  );
  return match?.[0] ?? "";
}

describe("AuthFormView (#11)", () => {
  it("#11 sign-in has labeled email and password fields and keeps redirectTo", () => {
    const html = render();
    expect(html).toMatch(/<label[^>]*for="email"/);
    expect(html).toMatch(/<label[^>]*for="password"/);
    expect(tagWith(html, "id", "name")).toBe("");
    // The link to sign-up carries redirectTo, so switching forms keeps it.
    expect(html).toContain('href="/sign-up?redirectTo=%2Fsaved"');
  });

  it("#11 sign-up adds a labeled name field", () => {
    expect(render({ mode: "sign-up" })).toMatch(/<label[^>]*for="name"/);
  });

  it("#11 shows field errors inline, linked to their input", () => {
    const html = render({
      mode: "sign-up",
      state: {
        error: "Check the highlighted fields.",
        fieldErrors: { password: ["Use at least 8 characters."] },
      },
    });
    const password = tagWith(html, "id", "password");
    expect(password).toContain('aria-invalid="true"');
    expect(password).toContain('aria-describedby="password-error"');
    expect(html).toContain("Use at least 8 characters.");
  });

  it("#11 shows a form error in an alert, as plain text", () => {
    const html = render({
      state: { error: "<script>alert(1)</script>" },
    });
    expect(html).toContain('role="alert"');
    // React itself appends a form-replay <script> for function actions, so check
    // that the error text was escaped rather than that no <script> exists at all.
    expect(html).not.toContain("<script>alert");
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
  });

  it("#11 refills the email but never the password", () => {
    const html = render({
      state: {
        error: "Wrong email or password.",
        values: { email: "buyer@example.test" },
      },
    });
    expect(tagWith(html, "id", "email")).toContain(
      'value="buyer@example.test"',
    );
    expect(tagWith(html, "id", "password")).not.toMatch(/value="[^"]+"/);
  });

  it("#11 disables the submit button while pending", () => {
    expect(tagWith(render({ pending: true }), "type", "submit")).toMatch(
      /disabled/,
    );
  });
});
