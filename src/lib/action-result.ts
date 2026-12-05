/**
 * The result every Server Action returns (CLAUDE.md: never throw raw errors at the UI).
 * `fieldErrors` carries inline form errors keyed by field name.
 */
export type FieldErrors<K extends string = string> = Partial<
  Record<K, string[]>
>;

export type ActionResult<T, K extends string = string> =
  | { ok: true; data: T }
  | { ok: false; error: string; fieldErrors?: FieldErrors<K> };
