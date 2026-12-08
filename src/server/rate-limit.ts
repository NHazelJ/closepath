import "server-only";

import { headers } from "next/headers";

import { Prisma } from "@/generated/prisma/client";
import { decideRateLimit, type RateLimitRule } from "@/lib/domain/rate-limit";
import { db } from "@/server/db";

/**
 * #14 A06 per-IP rate limit for app forms, in our own FormRateLimit table (sign-in and
 * sign-up use Better Auth's limiter and its rateLimit table instead). The rule itself is
 * the pure decideRateLimit; this file only loads and saves the counter.
 */

const MAX_IP_LENGTH = 64;
const MAX_ATTEMPTS = 3;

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
 * Counts one request for `form` from `ip`; true if it is allowed. Saves with a
 * compare-and-swap (create, or update only if the row is unchanged since we read it), so
 * two requests at the same moment can't both use the last slot. Gives up and refuses
 * after a few lost races (fails closed).
 */
export async function checkFormRateLimit(
  form: string,
  ip: string,
  rule: RateLimitRule,
): Promise<boolean> {
  const key = `${form}:${ip}`;
  const now = new Date();
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    const row = await db.formRateLimit.findUnique({
      where: { key },
      select: { count: true, windowStart: true },
    });
    const decision = decideRateLimit(row, rule, now);
    if (!decision.allowed) return false;
    const next = { count: decision.count, windowStart: decision.windowStart };

    if (row === null) {
      try {
        await db.formRateLimit.create({ data: { key, ...next } });
        return true;
      } catch (error) {
        if (!isUniqueViolation(error)) throw error;
        continue; // Another request created it first: read it again.
      }
    }
    const { count } = await db.formRateLimit.updateMany({
      where: { key, count: row.count, windowStart: row.windowStart },
      data: next,
    });
    if (count === 1) return true;
  }
  return false;
}

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  );
}
