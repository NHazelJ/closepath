import { type Browser, expect, type Page } from "@playwright/test";

/** Every seeded account's password (prisma/seed.ts, DEMO_PASSWORD). Test-only. */
const DEMO_PASSWORD = "closepath-demo";

export const BROKER_EMAIL = "broker@example.com";
/** The first active agent: the seeded Pasadena and Glendale rule sends leads to them. */
export const PASADENA_AGENT_EMAIL = "agent1@example.com";

/** A new page in its own browser context, signed in as a seeded account. */
export async function signedInPage(
  browser: Browser,
  email: string,
): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(DEMO_PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
  return page;
}

/** A visitor (no session) sends "Request info" on the first active home in `city`. */
export async function requestInfoInCity(
  browser: Browser,
  city: string,
  visitor: { name: string; email: string },
): Promise<void> {
  const page = await (await browser.newContext()).newPage();
  await page.goto(`/listings?${new URLSearchParams({ city })}`);
  await page
    .getByRole("main")
    .getByRole("link")
    .filter({ hasText: city })
    .first()
    .click();
  await expect(
    page.getByRole("heading", { name: "Request info" }),
  ).toBeVisible();

  await page.getByLabel("Name").fill(visitor.name);
  await page.getByLabel("Email").fill(visitor.email);
  await page.getByLabel("Phone (optional)").fill("(310) 555-0142");
  await page.getByLabel("Message").fill("Is this home still available?");
  await page.getByRole("button", { name: "Send" }).click();

  await expect(page.getByRole("status")).toHaveText(
    "Thanks, your message was sent. The agent will be in touch soon.",
  );
  await page.context().close();
}

/** A unique, fictional visitor for this run, so reruns never merge into an old lead. */
export function newVisitor(label: string): { name: string; email: string } {
  const id = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
  return {
    name: `E2E ${label} ${id}`,
    email: `e2e-${label.toLowerCase()}-${id}@example.test`,
  };
}
