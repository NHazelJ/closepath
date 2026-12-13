/** URL search params as Next.js passes them to a page. */
export type RawSearchParams = Record<string, string | string[] | undefined>;

/**
 * The value of one param, trimmed; blank counts as unset. A repeated param
 * (`?q=a&q=b`) uses its first value, on every page (F1-AC2, F2-AC2).
 */
export function firstValue(
  value: string | string[] | undefined,
): string | undefined {
  const first = Array.isArray(value) ? value[0] : value;
  const trimmed = first?.trim();
  return trimmed ? trimmed : undefined;
}
