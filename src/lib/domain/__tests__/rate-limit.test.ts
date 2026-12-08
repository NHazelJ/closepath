import { describe, expect, it } from "vitest";

import {
  REQUEST_INFO_RATE_LIMIT,
  decideRateLimit,
} from "@/lib/domain/rate-limit";

const RULE = { windowMs: 10 * 60_000, max: 3 };
const START = new Date("2026-12-08T18:00:00.000Z");
const at = (ms: number) => new Date(START.getTime() + ms);

describe("decideRateLimit", () => {
  it("#14 A06 allows the first request and starts a window", () => {
    expect(decideRateLimit(null, RULE, START)).toEqual({
      allowed: true,
      count: 1,
      windowStart: START,
    });
  });

  it("#14 A06 counts requests inside the window up to the max", () => {
    const decision = decideRateLimit(
      { count: 2, windowStart: START },
      RULE,
      at(60_000),
    );

    expect(decision).toEqual({ allowed: true, count: 3, windowStart: START });
  });

  it("#14 A06 blocks once the max is reached and leaves the record unchanged", () => {
    const decision = decideRateLimit(
      { count: 3, windowStart: START },
      RULE,
      at(60_000),
    );

    expect(decision).toEqual({ allowed: false, count: 3, windowStart: START });
  });

  it("#14 A06 still blocks 1 ms before the window ends", () => {
    const decision = decideRateLimit(
      { count: 3, windowStart: START },
      RULE,
      at(RULE.windowMs - 1),
    );

    expect(decision.allowed).toBe(false);
  });

  it("#14 A06 starts a new window exactly when the old one ends", () => {
    const now = at(RULE.windowMs);

    expect(
      decideRateLimit({ count: 3, windowStart: START }, RULE, now),
    ).toEqual({ allowed: true, count: 1, windowStart: now });
  });

  it("#14 A06 the request-info limit is 5 per 10 minutes", () => {
    expect(REQUEST_INFO_RATE_LIMIT).toEqual({ windowMs: 600_000, max: 5 });
  });
});
