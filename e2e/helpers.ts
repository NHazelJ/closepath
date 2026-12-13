import { type Browser, expect, type Page } from "@playwright/test";

/** Every seeded account's password (prisma/seed.ts, DEMO_PASSWORD). Test-only. */
const DEMO_PASSWORD = "closepath-demo";

export const BROKER_EMAIL = "broker@example.com";
/** The first active agent: the seeded Pasadena and Glendale rule sends leads to them. */
export const PASADENA_AGENT_EMAIL = "agent1@example.com";

let nextIp = 1;

/**
 * A new page in its own browser context, with its own client IP. Sign-in and sign-up
 * allow 5 per minute per IP and Request info 5 per 10 minutes (ADR-16), so the whole
 * suite from one IP would trip them. The app takes the first x-forwarded-for value as
 * the IP (Vercel sets it in production), so each context sends its own address from
 * TEST-NET-3 (203.0.113.0/24, reserved for documentation).
 */
export async function newPage(browser: Browser): Promise<Page> {
  const ip = `203.0.113.${nextIp++}`;
  const context = await browser.newContext({
    extraHTTPHeaders: { "x-forwarded-for": ip },
  });
  return context.newPage();
}

/** A new page in its own browser context, signed in as a seeded account. */
export async function signedInPage(
  browser: Browser,
  email: string,
): Promise<Page> {
  const page = await newPage(browser);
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
  const page = await newPage(browser);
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

/** The agent column of `email`'s row in the broker's lead table (F2-AC1: the broker sees every lead). */
export async function leadAgentName(
  broker: Page,
  email: string,
): Promise<string> {
  await broker.goto(`/agent/leads?${new URLSearchParams({ q: email })}`);
  const row = broker.getByRole("row").filter({ hasText: email });
  await expect(row).toHaveCount(1);
  return (await row.getByRole("cell").last().innerText()).trim();
}
