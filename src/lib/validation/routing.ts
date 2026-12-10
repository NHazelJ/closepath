import { z } from "zod";

/**
 * F4-AC3: the broker's routing-rule forms. FormData values come in as strings; blank
 * prices mean "no bound".
 */

export type RoutingRuleFormValues = {
  cities: string[];
  minPrice: number | null;
  maxPrice: number | null;
  agentId: string;
};

export type RoutingRuleField = keyof RoutingRuleFormValues;

export const routingRuleSchema = z.custom<RoutingRuleFormValues>(() => false);

export const moveRuleSchema = z.custom<{
  ruleId: string;
  direction: "up" | "down";
}>(() => false);

export const deleteRuleSchema = z.custom<{ ruleId: string }>(() => false);
