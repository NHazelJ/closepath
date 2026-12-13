import { expect, test } from "@playwright/test";

import {
  newVisitor,
  PASADENA_AGENT_EMAIL,
  requestInfoInCity,
  signedInPage,
} from "./helpers";

test("F1-AC8 F2-AC7 a visitor's Request info reaches the top of the assigned agent's call list", async ({
  browser,
}) => {
  const visitor = newVisitor("Capture");

  // F1-AC8: a visitor, not signed in, asks about a home. The seeded Pasadena rule
  // (F4-AC3) assigns the new lead to agent 1.
  await requestInfoInCity(browser, "Pasadena", visitor);

  // F2-AC7: agent 1 signs in and sees the new lead first in today's call list.
  const agent = await signedInPage(browser, PASADENA_AGENT_EMAIL);
  await agent.goto("/agent/leads");
  const callList = agent.getByRole("region", { name: "Today's call list" });
  const names = callList.getByRole("listitem").getByRole("link");
  await expect(names.first()).toHaveText(visitor.name);
});
