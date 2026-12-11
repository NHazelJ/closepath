/**
 * Sort helpers shared by the domain rules. Pure.
 */

/**
 * Ascending order without subtraction, so it is safe for strings and infinities.
 * Strings compare by code unit, not locale, so ids sort the same everywhere.
 * Swap the arguments for descending order.
 */
export function ascending<V extends number | string>(a: V, b: V): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}
