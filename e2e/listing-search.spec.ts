import { expect, type Page, test } from "@playwright/test";

/**
 * Price, beds and city of each listing card on the results page. Waits for the results
 * (they stream in after a skeleton) by their count heading, such as "12 homes".
 */
async function resultCards(
  page: Page,
): Promise<{ price: number; beds: number; city: string }[]> {
  const results = page.getByRole("region", { name: /^\d+ homes?$/ });
  await expect(results).toBeVisible();
  const texts = await results.getByRole("listitem").allInnerTexts();
  return texts.map((text) => {
    const lines = text
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);
    const price = Number((lines[0] ?? "").replace(/[^0-9]/g, ""));
    const beds = Number(/(\d+) beds?/.exec(text)?.[1]);
    return { price, beds, city: lines.at(-1) ?? "" };
  });
}

test("F1-AC2 F1-AC3 combined filters and a sort live in the URL and every result matches", async ({
  page,
}) => {
  await page.goto("/listings");
  const filters = page.getByRole("form", { name: "Search filters" });
  await filters.getByLabel("City").fill("Anaheim");
  await filters.getByLabel("Min beds").fill("3");
  await filters
    .getByLabel("Sort by")
    .selectOption({ label: "Price (high to low)" });
  await filters.getByRole("button", { name: "Search" }).click();

  await expect(page).toHaveURL(/city=Anaheim/);
  await expect(page).toHaveURL(/minBeds=3/);
  await expect(page).toHaveURL(/sort=price_desc/);

  const cards = await resultCards(page);
  expect(cards.length).toBeGreaterThan(0);
  for (const card of cards) {
    expect(card.city).toBe("Anaheim");
    expect(card.beds).toBeGreaterThanOrEqual(3);
  }
  const prices = cards.map((card) => card.price);
  expect(prices).toEqual([...prices].sort((a, b) => b - a));
});

test("F1-AC4 no matches says so and Clear filters goes back to every listing", async ({
  page,
}) => {
  await page.goto("/listings?city=Nowhereville");
  await expect(page.getByText("No homes match your search.")).toBeVisible();
  await page.getByRole("link", { name: "Clear filters" }).click();
  await expect(page).toHaveURL(/\/listings$/);
  expect((await resultCards(page)).length).toBeGreaterThan(0);
});

test("F1-AC5 invalid filters are ignored with a message, and the page still works", async ({
  page,
}) => {
  await page.goto("/listings?minPrice=-5&minBeds=abc");
  const warnings = page.getByRole("status").filter({
    hasText: "Some filters were ignored:",
  });
  await expect(warnings).toContainText(
    "Min price must be a whole number of 0 or more, so it was ignored.",
  );
  await expect(warnings).toContainText(
    "Min beds must be a whole number of 0 or more, so it was ignored.",
  );
  expect((await resultCards(page)).length).toBeGreaterThan(0);
});
