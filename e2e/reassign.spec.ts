import { expect, test } from "@playwright/test";

import {
  BROKER_EMAIL,
  leadAgentName,
  newVisitor,
  requestInfoInCity,
  signedInPage,
} from "./helpers";

test("F4-AC6 the broker reassigns a lead, and the timeline records it", async ({
  browser,
}) => {
  const visitor = newVisitor("Reassign");
  await requestInfoInCity(browser, "Pasadena", visitor);

  const broker = await signedInPage(browser, BROKER_EMAIL);
  const fromAgent = await leadAgentName(broker, visitor.email);
  // The lead is in the call list too; open it from the table.
  await broker
    .getByRole("table")
    .getByRole("link", { name: visitor.name })
    .click();

  await expect(broker).toHaveURL(/\/agent\/leads\/[^/?]+$/);
  const select = broker.getByLabel("Reassign to");
  await expect(select).toBeVisible();
  const toAgent = (await select.locator("option:enabled").allInnerTexts())
    .map((name) => name.trim())
    .find((name) => name !== fromAgent);
  if (toAgent === undefined)
    throw new Error("No other active agent to reassign to.");
  await select.selectOption({ label: toAgent });
  await broker.getByRole("button", { name: "Reassign", exact: true }).click();
  await expect(broker.getByText("Lead reassigned.")).toBeVisible();

  const timeline = broker.getByRole("region", { name: "Timeline" });
  await expect(
    timeline.getByRole("listitem").filter({ hasText: "Reassigned" }),
  ).toContainText(`${fromAgent} → ${toAgent}`);

  expect(await leadAgentName(broker, visitor.email)).toBe(toAgent);
});
