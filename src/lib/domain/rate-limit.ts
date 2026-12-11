/**
 * #14 A06 fixed-window rate limit for app forms (sign-in and sign-up use Better Auth's
 * own limiter instead). Pure: the DAL loads the record and passes `now`, then saves the
 * returned count and window start when the request is allowed.
 */

export type RateLimitRule = { windowMs: number; max: number };
export type RateLimitRecord = { count: number; windowStart: Date };
export type RateLimitDecision = RateLimitRecord & { allowed: boolean };

/** "Request info": 5 per 10 minutes per IP. Loose, so a shared network rarely hits it. */
export const REQUEST_INFO_RATE_LIMIT: RateLimitRule = {
  windowMs: 10 * 60_000,
  max: 5,
};

export function decideRateLimit(
  record: RateLimitRecord | null,
  rule: RateLimitRule,
  now: Date,
): RateLimitDecision {
  if (
    record === null ||
    now.getTime() - record.windowStart.getTime() >= rule.windowMs
  ) {
    return { allowed: true, count: 1, windowStart: now };
  }
  if (record.count >= rule.max) return { allowed: false, ...record };
  return {
    allowed: true,
    count: record.count + 1,
    windowStart: record.windowStart,
  };
}
