import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import {
  AuthFormView,
  type AuthFormViewProps,
} from "@/components/auth/auth-form-view";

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

/** The opening tag of the element with this id, e.g. `<input id="email" ...>`. */
function tagWithId(html: string, id: string): string {
  const match = html.match(new RegExp(`<[a-z]+[^>]*\\sid="${id}"[^>]*>`));
  return match?.[0] ?? "";
}

describe("AuthFormView sign-in (#11)", () => {
  const html = render();

  it("#11 has labeled email and password fields", () => {
    expect(html).toMatch(/<label[^>]*for="email"[^>]*>[^<]*Email/i);
    expect(html).toMatch(/<label[^>]*for="password"[^>]*>[^<]*Password/i);
    expect(tagWithId(html, "email")).toMatch(/type="email"/);
    expect(tagWithId(html, "email")).toMatch(/name="email"/);
    expect(tagWithId(html, "password")).toMatch(/type="password"/);
    expect(tagWithId(html, "password")).toMatch(
      /autoComplete="current-password"|autocomplete="current-password"/,
    );
  });

  it("#11 has no name field", () => {
    expect(tagWithId(html, "name")).toBe("");
  });

  it("#11 carries redirectTo in a hidden input", () => {
    expect(html).toMatch(
      /<input[^>]*type="hidden"[^>]*name="redirectTo"[^>]*value="\/saved"|<input[^>]*name="redirectTo"[^>]*type="hidden"[^>]*value="\/saved"|<input[^>]*value="\/saved"[^>]*name="redirectTo"/,
    );
  });

  it("#11 has a Sign in button and a link to sign up that keeps redirectTo", () => {
    expect(html).toMatch(/<button[^>]*type="submit"[^>]*>[^<]*Sign in/);
    expect(html).toContain('href="/sign-up?redirectTo=%2Fsaved"');
  });
});

describe("AuthFormView sign-up (#11)", () => {
  const html = render({ mode: "sign-up" });

  it("#11 adds a labeled name field", () => {
    expect(html).toMatch(/<label[^>]*for="name"[^>]*>[^<]*Name/i);
    expect(tagWithId(html, "name")).toMatch(/name="name"/);
  });

  it("#11 uses new-password autocomplete and a Create account button", () => {
    expect(tagWithId(html, "password")).toMatch(
      /autoComplete="new-password"|autocomplete="new-password"/,
    );
    expect(html).toMatch(/<button[^>]*type="submit"[^>]*>[^<]*Create account/);
    expect(html).toContain('href="/sign-in?redirectTo=%2Fsaved"');
  });
});

describe("AuthFormView errors and pending (#11)", () => {
  it("#11 shows inline field errors linked to their inputs", () => {
    const html = render({
      mode: "sign-up",
      state: {
        ok: false,
        error: "Check the highlighted fields.",
        fieldErrors: { password: ["Use at least 8 characters."] },
      },
    });
    const password = tagWithId(html, "password");
    expect(password).toContain('aria-invalid="true"');
    expect(password).toContain('aria-describedby="password-error"');
    expect(tagWithId(html, "password-error")).not.toBe("");
    expect(html).toContain("Use at least 8 characters.");
    expect(tagWithId(html, "email")).not.toContain('aria-invalid="true"');
  });

  it("#11 shows a form-level error in an alert", () => {
    const html = render({
      state: { ok: false, error: "Wrong email or password." },
    });
    expect(html).toMatch(/role="alert"[^>]*>[\s\S]*Wrong email or password\./);
  });

  it("#11 renders error text as plain text, never as HTML", () => {
    const html = render({
      state: { ok: false, error: "<script>alert(1)</script>" },
    });
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
  });

  it("#11 refills name and email but never the password", () => {
    const html = render({
      mode: "sign-up",
      state: {
        ok: false,
        error: "That email already has an account.",
        values: { name: "Test Buyer", email: "buyer@example.test" },
      },
    });
    expect(tagWithId(html, "name")).toContain('value="Test Buyer"');
    expect(tagWithId(html, "email")).toContain('value="buyer@example.test"');
    expect(tagWithId(html, "password")).not.toMatch(/value="[^"]+"/);
  });

  it("#11 disables the button while pending", () => {
    const signIn = render({ pending: true });
    expect(signIn).toMatch(/<button[^>]*disabled[^>]*>[^<]*Signing in…/);
    const signUp = render({ mode: "sign-up", pending: true });
    expect(signUp).toMatch(/<button[^>]*disabled[^>]*>[^<]*Creating account…/);
  });
});
