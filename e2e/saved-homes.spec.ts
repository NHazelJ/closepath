import { expect, test } from "@playwright/test";

import { newPage, newVisitor } from "./helpers";

test("F1-AC7 a visitor's Save leads to sign-up and back, then the home is saved and unsaved", async ({
  browser,
}) => {
  const buyer = newVisitor("Buyer");
  const page = await newPage(browser);

  await page.goto("/listings?city=Burbank");
  await page
    .getByRole("main")
    .getByRole("link")
    .filter({ hasText: "Burbank" })
    .first()
    .click();
  await expect(page).toHaveURL(/\/listings\/[^/?]+$/);
  await expect(
    page.getByRole("heading", { name: "Request info" }),
  ).toBeVisible();
  const address = (
    await page.getByRole("heading", { level: 1 }).innerText()
  ).trim();
  const listingUrl = page.url();

  // A visitor's Save goes to sign-in; the switch to sign-up keeps the way back.
  await page.getByRole("link", { name: "Save", exact: true }).click();
  await expect(page).toHaveURL(/\/sign-in\?/);
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await page.getByRole("link", { name: "Create an account" }).click();
  await expect(page).toHaveURL(/\/sign-up\?/);
  await expect(
    page.getByRole("heading", { name: "Create an account" }),
  ).toBeVisible();

  // #11 sign-up: a new homebuyer account, signed in straight away. Next keeps the
  // listing page in the DOM, hidden, after a client-side navigation, so its Request
  // info fields also match these labels: only the visible ones are the sign-up form.
  const field = (label: string) =>
    page.getByLabel(label, { exact: true }).filter({ visible: true });
  await field("Name").fill(buyer.name);
  await field("Email").fill(buyer.email);
  await field("Password").fill("e2e-password-1");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(listingUrl);
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();

  // Save, then find it on /saved.
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Saved", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("link", { name: "Saved homes" }).click();
  await expect(
    page.getByRole("heading", { name: "Saved homes" }),
  ).toBeVisible();
  await expect(page.getByRole("main").getByRole("listitem")).toHaveCount(1);
  await expect(page.getByRole("main").getByRole("listitem")).toContainText(
    address,
  );

  // Unsave, and /saved is empty again.
  await page.goto(listingUrl);
  await page.getByRole("button", { name: "Saved", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Save", exact: true }),
  ).toHaveAttribute("aria-pressed", "false");
  await page.goto("/saved");
  await expect(
    page.getByText("You haven't saved any homes yet."),
  ).toBeVisible();
});
