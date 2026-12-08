import "server-only";

import { headers } from "next/headers";

import { decideRateLimit, type RateLimitRule } from "@/lib/domain/rate-limit";
import { db, lockForTransaction } from "@/server/db";

/**
 * #14 A06 per-IP rate limit for app forms, in our own FormRateLimit table (sign-in and
 * sign-up use Better Auth's limiter and its rateLimit table instead). The rule itself is
 * the pure decideRateLimit; this file only loads and saves the counter.
 */

const MAX_IP_LENGTH = 64;

/**
 * The visitor's IP: the first x-forwarded-for value, which Vercel's edge sets from the
 * real connection. "unknown" when missing (local development), so it still works.
 */
export async function clientIp(): Promise<string> {
  const forwarded = (await headers()).get("x-forwarded-for");
  const first = forwarded?.split(",")[0]?.trim();
  return first ? first.slice(0, MAX_IP_LENGTH) : "unknown";
}

/**
 * Counts one request for `form` from `ip`; true if it is allowed. Runs under a lock on
 * the key, so simultaneous requests from one IP are counted one at a time: none is
 * wrongly refused, and two can't both take the last slot.
 */
export async function checkFormRateLimit(
  form: string,
  ip: string,
  rule: RateLimitRule,
): Promise<boolean> {
  const key = `${form}:${ip}`;
  const now = new Date();
  return db.$transaction(async (tx) => {
    await lockForTransaction(tx, `form-rate-limit:${key}`);
    const row = await tx.formRateLimit.findUnique({
      where: { key },
      select: { count: true, windowStart: true },
    });
    const decision = decideRateLimit(row, rule, now);
    if (!decision.allowed) return false;
    const next = { count: decision.count, windowStart: decision.windowStart };
    await tx.formRateLimit.upsert({
      where: { key },
      create: { key, ...next },
      update: next,
    });
    return true;
  });
}
