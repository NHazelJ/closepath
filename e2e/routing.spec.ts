import { expect, test } from "@playwright/test";

import {
  BROKER_EMAIL,
  newVisitor,
  PASADENA_AGENT_EMAIL,
  requestInfoInCity,
  signedInPage,
} from "./helpers";

/** No seeded rule names Torrance, so a new rule for it decides where its leads go. */
const CITY = "Torrance";

test("F4-AC3 a new lead for a city goes to the agent the broker's new rule names", async ({
  browser,
}) => {
  const broker = await signedInPage(browser, BROKER_EMAIL);
  await broker.goto("/broker/routing");
  await broker.getByLabel("Cities").fill(CITY);
  const agentSelect = broker.getByLabel("Agent");
  // The second active agent, so the rule is not simply the round-robin's first pick.
  const activeAgents = (
    await agentSelect.locator("option:enabled").allInnerTexts()
  )
    .map((name) => name.trim())
    .filter((name) => !name.endsWith("(inactive)"));
  const agentName = activeAgents[1];
  await agentSelect.selectOption({ label: agentName });
  await broker.getByRole("button", { name: "Add rule" }).click();
  await expect(broker.getByRole("status")).toHaveText("Rule added.");

  const visitor = newVisitor("Routing");
  await requestInfoInCity(browser, CITY, visitor);

  // The broker's lead table names each lead's agent (F2-AC1, F4-AC3).
  await broker.goto(
    `/agent/leads?${new URLSearchParams({ q: visitor.email })}`,
  );
  const row = broker.getByRole("row").filter({ hasText: visitor.email });
  await expect(row).toHaveCount(1);
  await expect(row.getByRole("cell").last()).toHaveText(agentName);
});

test("F4-AC1 an agent can't open the broker dashboard", async ({ browser }) => {
  const agent = await signedInPage(browser, PASADENA_AGENT_EMAIL);
  await agent.goto("/broker");
  await expect(agent.getByRole("heading", { name: "Forbidden" })).toBeVisible();
  await expect(agent.getByRole("table")).toHaveCount(0);
});
