import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import {
  type RoutingForm,
  RoutingRulesTable,
  RuleFormView,
  RuleRowActionsView,
} from "@/components/broker/routing-rules";
import type { RoutingRuleRow } from "@/server/routing";

const IDLE: RoutingForm = { state: null, pending: false, action: () => {} };

/** Fictional rules, in priority order. */
const RULES: RoutingRuleRow[] = [
  {
    id: "r1",
    priority: 1,
    cities: ["Pasadena", "Glendale"],
    minPrice: 500_000,
    maxPrice: 900_000,
    agentId: "a",
    agentName: "Avery Agent",
    agentActive: true,
  },
  {
    id: "r2",
    priority: 2,
    cities: [],
    minPrice: 1_000_000,
    maxPrice: null,
    agentId: "c",
    agentName: "Casey Agent",
    agentActive: false,
  },
  {
    id: "r3",
    priority: 3,
    cities: ["Burbank"],
    minPrice: null,
    maxPrice: 400_000,
    agentId: "b",
    agentName: "Blake Agent",
    agentActive: true,
  },
];

/** The text of the markup, tags removed. */
const text = (html: string) => html.replace(/<[^>]+>/g, " ");

const table = (rules: readonly RoutingRuleRow[] = RULES) =>
  renderToStaticMarkup(
    <RoutingRulesTable
      rules={rules}
      actions={(rule, index) => <span>{`actions ${rule.id} ${index}`}</span>}
    />,
  );

describe("RoutingRulesTable", () => {
  it("F4-AC3 lists rules in the order given, numbered from 1", () => {
    const html = text(table());

    expect(html).toMatch(/1\s+Pasadena, Glendale/);
    expect(html.indexOf("Avery Agent")).toBeLessThan(
      html.indexOf("Casey Agent"),
    );
    expect(html.indexOf("Casey Agent")).toBeLessThan(
      html.indexOf("Blake Agent"),
    );
  });

  it("F4-AC3 describes each rule's cities and price range", () => {
    const html = text(table());

    expect(html).toContain("$500,000 to $900,000");
    expect(html).toMatch(/Any city\s+\$1,000,000 and up/);
    expect(html).toContain("Up to $400,000");
  });

  it("F4-AC5 marks a rule whose agent is inactive as skipped", () => {
    expect(text(table())).toMatch(/Casey Agent\s+Inactive: skipped/);
  });

  it("F4-AC3 shows each rule's controls", () => {
    expect(text(table())).toContain("actions r2 1");
  });

  it("F4-AC4 explains that every lead goes round-robin when there are no rules", () => {
    expect(text(table([]))).toContain(
      "No rules yet. Every new lead goes round-robin to the active agents.",
    );
  });
});

describe("RuleFormView", () => {
  const AGENTS = [
    { id: "a", name: "Avery Agent", active: true },
    { id: "c", name: "Casey Agent", active: false },
  ];
  const render = (form: RoutingForm = IDLE) =>
    renderToStaticMarkup(<RuleFormView agents={AGENTS} form={form} />);

  it("F4-AC3 has labeled fields for cities, the price range and the agent", () => {
    const html = render();

    for (const [id, label] of [
      ["rule-cities", "Cities"],
      ["rule-min-price", "Min price"],
      ["rule-max-price", "Max price"],
      ["rule-agent", "Agent"],
    ]) {
      expect(html).toMatch(new RegExp(`<label[^>]*for="${id}"[^>]*>${label}`));
      expect(html).toMatch(new RegExp(`id="${id}"`));
    }
    expect(html).toContain('<option value="c">Casey Agent (inactive)</option>');
    expect(html).toContain(">Add rule</button>");
  });

  it("F4-AC3 shows a field's error inline, linked to that field", () => {
    const html = render({
      ...IDLE,
      state: {
        ok: false,
        error: "Max price must be at least the min price.",
        field: "maxPrice",
      },
    });

    expect(html).toMatch(
      /<input[^>]*id="rule-max-price"[^>]*aria-describedby="rule-max-price-error"/,
    );
    expect(html).toMatch(
      /<p id="rule-max-price-error" role="alert"[^>]*>Max price must be at least the min price.<\/p>/,
    );
  });

  it("F4-AC3 shows an error with no field above the button", () => {
    const html = render({
      ...IDLE,
      state: { ok: false, error: "Only the broker can change routing." },
    });

    expect(html).toMatch(
      /role="alert"[^>]*>Only the broker can change routing.<\/p>/,
    );
  });
});

/** The opening tag of the button whose value is `value`, whatever its attribute order. */
function buttonWithValue(html: string, value: string): string {
  return (
    html
      .match(/<button[^>]*>/g)
      ?.find((tag) => tag.includes(` value="${value}"`)) ?? ""
  );
}

/** A real `disabled` attribute, not a Tailwind `disabled:` class. */
const isDisabled = (tag: string) => /\sdisabled=""/.test(tag);

describe("RuleRowActionsView", () => {
  const render = (canMoveUp: boolean, canMoveDown: boolean) =>
    renderToStaticMarkup(
      <RuleRowActionsView
        ruleId="r2"
        canMoveUp={canMoveUp}
        canMoveDown={canMoveDown}
        move={IDLE}
        remove={IDLE}
      />,
    );

  it("F4-AC3 has move up, move down and delete buttons for the rule", () => {
    const html = render(true, true);

    expect(buttonWithValue(html, "up")).toContain('name="direction"');
    expect(buttonWithValue(html, "down")).toContain('name="direction"');
    expect(html).toContain(">Delete</button>");
    expect(html.match(/name="ruleId" value="r2"/g)).toHaveLength(2);
  });

  it("F4-AC3 the buttons have names that say which way they move", () => {
    const html = render(true, true);

    expect(html).toContain('aria-label="Move rule up"');
    expect(html).toContain('aria-label="Move rule down"');
  });

  it("F4-AC3 disables moving past either end", () => {
    const html = render(false, true);

    expect(isDisabled(buttonWithValue(html, "up"))).toBe(true);
    expect(isDisabled(buttonWithValue(html, "down"))).toBe(false);
  });
});
