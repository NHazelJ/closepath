import { z } from "zod";

/**
 * F4-AC3: the broker's routing-rule forms. FormData values come in as strings (or are
 * missing); blank prices mean "no bound".
 */

const CITY_MAX_LENGTH = 60;
const MAX_CITIES = 20;
const PRICE_ERROR = "Enter a whole dollar amount, such as 500000.";

/** A missing form field reads as blank. */
const text = (schema: z.ZodString) =>
  z.preprocess((value) => value ?? "", schema);

/** "Pasadena, Glendale,, pasadena" → ["Pasadena", "Glendale"]. */
function splitCities(raw: string): string[] {
  const seen = new Set<string>();
  return raw
    .split(",")
    .map((city) => city.trim())
    .filter((city) => {
      const key = city.toLowerCase();
      if (city === "" || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

const price = text(
  z.string().trim().max(9, PRICE_ERROR).regex(/^\d*$/, PRICE_ERROR),
).transform((value) => (value === "" ? null : Number(value)));

const idSchema = (message: string) =>
  text(z.string().min(1, message).max(100, message));

export const routingRuleSchema = z
  .object({
    cities: text(z.string().max(2_000, "Use fewer cities."))
      .transform(splitCities)
      .pipe(
        z
          .array(
            z
              .string()
              .max(
                CITY_MAX_LENGTH,
                `Each city can be at most ${CITY_MAX_LENGTH} characters.`,
              ),
          )
          .max(MAX_CITIES, `Use at most ${MAX_CITIES} cities.`),
      ),
    minPrice: price,
    maxPrice: price,
    agentId: idSchema("Choose an agent."),
  })
  .superRefine((rule, ctx) => {
    if (
      rule.cities.length === 0 &&
      rule.minPrice === null &&
      rule.maxPrice === null
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["cities"],
        message: "Add a city or a price range.",
      });
    }
    if (
      rule.minPrice !== null &&
      rule.maxPrice !== null &&
      rule.minPrice > rule.maxPrice
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["maxPrice"],
        message: "Max price must be at least the min price.",
      });
    }
  });

export type RoutingRuleFormValues = z.output<typeof routingRuleSchema>;

export type RoutingRuleField = keyof RoutingRuleFormValues;

const ruleId = idSchema("Missing rule.");

export const moveRuleSchema = z.object({
  ruleId,
  direction: z.enum(["up", "down"], { error: "Choose a direction." }),
});

export const deleteRuleSchema = z.object({ ruleId });
