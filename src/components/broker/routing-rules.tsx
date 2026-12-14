import type { ReactNode } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { formatPrice } from "@/lib/utils/format";
import type { RoutingRuleField } from "@/lib/validation/routing";
import type { RoutingActionResult } from "@/server/actions/routing";
import type { RoutingAgentOption, RoutingRuleRow } from "@/server/routing";

/**
 * F4-AC3: the routing-rule views. Pure, so they can be tested without a browser;
 * routing-rule-panels.tsx wires the forms to the Server Actions.
 */

export type RoutingForm = {
  state: RoutingActionResult | null;
  pending: boolean;
  action: (formData: FormData) => void;
};

const CELL = "px-4 py-3 align-top";
const HEADER = "px-4 py-2 text-left font-medium text-muted-foreground";

function describeCities(cities: readonly string[]): string {
  return cities.length === 0 ? "Any city" : cities.join(", ");
}

function describePrice(min: number | null, max: number | null): string {
  if (min !== null && max !== null) {
    return `${formatPrice(min)} to ${formatPrice(max)}`;
  }
  if (min !== null) return `${formatPrice(min)} and up`;
  if (max !== null) return `Up to ${formatPrice(max)}`;
  return "Any price";
}

/** The rules in the order given (the DAL sorts by priority), numbered from 1. */
export function RoutingRulesTable({
  rules,
  actions,
}: {
  rules: readonly RoutingRuleRow[];
  /** The move and delete controls for a rule; the page wires them to the actions. */
  actions: (rule: RoutingRuleRow, index: number) => ReactNode;
}) {
  if (rules.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No rules yet. Every new lead goes round-robin to the active agents.
      </p>
    );
  }
  return (
    <div className="overflow-x-auto rounded-xl ring-1 ring-foreground/10">
      <table className="w-full text-sm">
        <caption className="sr-only">
          Routing rules: a new lead goes to the first rule it matches
        </caption>
        <thead className="border-b bg-muted/50">
          <tr>
            <th scope="col" className={HEADER}>
              Order
            </th>
            <th scope="col" className={HEADER}>
              Cities
            </th>
            <th scope="col" className={HEADER}>
              Price
            </th>
            <th scope="col" className={HEADER}>
              Agent
            </th>
            <th scope="col" className={HEADER}>
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rules.map((rule, index) => (
            <tr key={rule.id} className="border-b last:border-0">
              <td className={CELL}>{index + 1}</td>
              <td className={CELL}>{describeCities(rule.cities)}</td>
              <td className={CELL}>
                {describePrice(rule.minPrice, rule.maxPrice)}
              </td>
              <td className={CELL}>
                {rule.agentName}
                {rule.agentActive ? null : (
                  <Badge variant="outline" className="ml-2">
                    Inactive: skipped
                  </Badge>
                )}
              </td>
              <td className={CELL}>{actions(rule, index)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const FIELD_IDS: Record<RoutingRuleField, string> = {
  cities: "rule-cities",
  minPrice: "rule-min-price",
  maxPrice: "rule-max-price",
  agentId: "rule-agent",
};

/** The add-rule form. A field's error shows under it; any other error above the button. */
export function RuleFormView({
  agents,
  form,
}: {
  agents: readonly RoutingAgentOption[];
  form: RoutingForm;
}) {
  const state = form.state;
  const failed = state !== null && !state.ok ? state : null;
  const errorFor = (field: RoutingRuleField) =>
    failed?.field === field ? failed.error : null;
  const fieldProps = (field: RoutingRuleField) => {
    const error = errorFor(field);
    return {
      id: FIELD_IDS[field],
      name: field,
      "aria-invalid": error !== null ? true : undefined,
      "aria-describedby":
        error !== null ? `${FIELD_IDS[field]}-error` : undefined,
    };
  };
  const fieldError = (field: RoutingRuleField) => {
    const error = errorFor(field);
    return error === null ? null : (
      <p
        id={`${FIELD_IDS[field]}-error`}
        role="alert"
        className="text-sm text-destructive"
      >
        {error}
      </p>
    );
  };

  return (
    <form action={form.action} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor={FIELD_IDS.cities}>Cities</Label>
        <Input
          {...fieldProps("cities")}
          type="text"
          placeholder="Pasadena, Glendale"
        />
        <p className="text-xs text-muted-foreground">
          Separate cities with commas. Leave blank for any city.
        </p>
        {fieldError("cities")}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor={FIELD_IDS.minPrice}>Min price</Label>
          <Input {...fieldProps("minPrice")} type="text" inputMode="numeric" />
          {fieldError("minPrice")}
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor={FIELD_IDS.maxPrice}>Max price</Label>
          <Input {...fieldProps("maxPrice")} type="text" inputMode="numeric" />
          {fieldError("maxPrice")}
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor={FIELD_IDS.agentId}>Agent</Label>
        <NativeSelect
          {...fieldProps("agentId")}
          required
          defaultValue=""
          className="w-full"
        >
          <option value="" disabled>
            Choose an agent
          </option>
          {agents.map((agent) => (
            <option key={agent.id} value={agent.id}>
              {agent.active ? agent.name : `${agent.name} (inactive)`}
            </option>
          ))}
        </NativeSelect>
        {fieldError("agentId")}
      </div>
      {failed !== null && failed.field === undefined ? (
        <p role="alert" className="text-sm text-destructive">
          {failed.error}
        </p>
      ) : null}
      {state?.ok === true ? (
        <p role="status" className="text-sm text-muted-foreground">
          Rule added.
        </p>
      ) : null}
      <Button type="submit" disabled={form.pending} className="self-start">
        {form.pending ? "Saving…" : "Add rule"}
      </Button>
    </form>
  );
}

/** Move up, move down and delete for one rule. */
export function RuleRowActionsView({
  ruleId,
  canMoveUp,
  canMoveDown,
  move,
  remove,
}: {
  ruleId: string;
  canMoveUp: boolean;
  canMoveDown: boolean;
  move: RoutingForm;
  remove: RoutingForm;
}) {
  const error = [move.state, remove.state].find(
    (state) => state !== null && !state.ok,
  );
  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex gap-2">
        <form action={move.action} className="flex gap-1">
          <input type="hidden" name="ruleId" value={ruleId} />
          <Button
            type="submit"
            name="direction"
            value="up"
            variant="outline"
            size="sm"
            aria-label="Move rule up"
            disabled={!canMoveUp || move.pending}
          >
            ↑
          </Button>
          <Button
            type="submit"
            name="direction"
            value="down"
            variant="outline"
            size="sm"
            aria-label="Move rule down"
            disabled={!canMoveDown || move.pending}
          >
            ↓
          </Button>
        </form>
        <form action={remove.action}>
          <input type="hidden" name="ruleId" value={ruleId} />
          <Button
            type="submit"
            variant="destructive"
            size="sm"
            disabled={remove.pending}
          >
            Delete
          </Button>
        </form>
      </div>
      {error !== undefined && error !== null && !error.ok ? (
        <p role="alert" className="text-sm text-destructive">
          {error.error}
        </p>
      ) : null}
    </div>
  );
}

/** Loading state for /broker/routing. */
export function RoutingSkeleton() {
  return (
    <div role="status" aria-live="polite" className="flex flex-col gap-6">
      <span className="sr-only">Loading routing rules…</span>
      <div aria-hidden className="h-72 animate-pulse rounded-xl bg-muted" />
    </div>
  );
}
