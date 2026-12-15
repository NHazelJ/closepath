import { expect, test } from "@playwright/test";

import {
  BROKER_EMAIL,
  leadAgentName,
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
  expect(await leadAgentName(broker, visitor.email)).toBe(agentName);
});

test("F4-AC4 F4-AC5 leads no rule can place go round-robin, one per active agent, never to an inactive one", async ({
  browser,
}) => {
  const broker = await signedInPage(browser, BROKER_EMAIL);
  await broker.goto("/broker/routing");
  const options = (
    await broker.getByLabel("Agent").locator("option:enabled").allInnerTexts()
  ).map((name) => name.trim());
  const activeAgents = options.filter((name) => !name.endsWith("(inactive)"));
  const inactiveAgents = options
    .filter((name) => name.endsWith("(inactive)"))
    .map((name) => name.replace(/\s*\(inactive\)$/, ""));

  // Long Beach matches no rule. Irvine's seeded rule names the inactive agent, so its
  // lead falls through to round-robin too (F4-AC5).
  const cities = [
    "Irvine",
    ...Array<string>(activeAgents.length - 1).fill("Long Beach"),
  ];
  const visitors = cities.map((_, i) => newVisitor(`RoundRobin${i}`));
  for (const [i, city] of cities.entries()) {
    await requestInfoInCity(browser, city, visitors[i]);
  }

  // One lead per active agent: counts differ by at most 1 (here, exactly 1 each).
  const assigned: string[] = [];
  for (const visitor of visitors) {
    assigned.push(await leadAgentName(broker, visitor.email));
  }
  expect([...assigned].sort()).toEqual([...activeAgents].sort());
  for (const name of inactiveAgents) expect(assigned).not.toContain(name);
});

test("F4-AC1 an agent can't open the broker dashboard", async ({ browser }) => {
  const agent = await signedInPage(browser, PASADENA_AGENT_EMAIL);
  await agent.goto("/broker");
  await expect(agent.getByRole("heading", { name: "Forbidden" })).toBeVisible();
  await expect(agent.getByRole("table")).toHaveCount(0);
});
