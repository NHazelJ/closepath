import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { UserNav } from "@/components/layout/user-nav";

const signOut = async () => {};

describe("UserNav (#11)", () => {
  it("#11 offers sign in and sign up when signed out", () => {
    const html = renderToStaticMarkup(
      <UserNav user={null} signOut={signOut} />,
    );
    expect(html).toContain('href="/sign-in"');
    expect(html).toContain('href="/sign-up"');
    expect(html).not.toContain("Sign out");
  });

  it.each([
    ["HOMEBUYER", "Homebuyer", "/saved"],
    ["AGENT", "Agent", "/agent/leads"],
    ["BROKER", "Broker", "/broker"],
  ] as const)(
    "#11 a signed-in %s sees their name, role, home link and Sign out",
    (role, label, href) => {
      const html = renderToStaticMarkup(
        <UserNav user={{ name: "Test User", role }} signOut={signOut} />,
      );
      expect(html).toContain("Test User");
      expect(html).toContain(label);
      expect(html).toContain(`href="${href}"`);
      expect(html).toContain("Sign out");
    },
  );
});
