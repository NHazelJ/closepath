import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { UserNav } from "@/components/layout/user-nav";

const signOut = async () => {};

describe("UserNav (#11)", () => {
  it("#11 offers sign in and sign up when signed out", () => {
    const html = renderToStaticMarkup(
      <UserNav user={null} signOut={signOut} />,
    );
    expect(html).toMatch(/<a[^>]*href="\/sign-in"[^>]*>[^<]*Sign in/);
    expect(html).toMatch(/<a[^>]*href="\/sign-up"[^>]*>[^<]*Sign up/);
    expect(html).not.toContain("Sign out");
  });

  it("#11 shows the name, role and a sign-out button when signed in", () => {
    const html = renderToStaticMarkup(
      <UserNav
        user={{ name: "Test Agent", role: "AGENT" }}
        signOut={signOut}
      />,
    );
    expect(html).toContain("Test Agent");
    expect(html).toContain("Agent");
    expect(html).toMatch(
      /<form[\s\S]*<button[^>]*type="submit"[^>]*>[^<]*Sign out/,
    );
    expect(html).not.toContain('href="/sign-in"');
  });

  it.each([
    ["HOMEBUYER", "Homebuyer", "/saved"],
    ["AGENT", "Agent", "/agent/leads"],
    ["BROKER", "Broker", "/broker"],
  ] as const)(
    "#11 a %s sees the %s label and a link to %s",
    (role, label, href) => {
      const html = renderToStaticMarkup(
        <UserNav user={{ name: "Test User", role }} signOut={signOut} />,
      );
      expect(html).toContain(label);
      expect(html).toContain(`href="${href}"`);
    },
  );
});
