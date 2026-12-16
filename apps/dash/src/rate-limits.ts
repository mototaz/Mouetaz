import { hashRateLimitSubject } from "../../../packages/crypto/src/rate-limit.js";

export interface RateLimitStatement {
  bind(...values: (string | number)[]): RateLimitStatement;
  first<T>(): Promise<T | null>;
}

export interface RateLimitDatabase {
  prepare(query: string): RateLimitStatement;
}

export interface RateLimitDecision {
  allowed: boolean;
  remaining: number;
  resetAt: number;
}

export const RATE_LIMIT_UPSERT = `
INSERT INTO security_rate_limits (key_hash, window_start, count)
VALUES (?, ?, 1)
ON CONFLICT(key_hash) DO UPDATE SET
  count = CASE
    WHEN security_rate_limits.window_start = excluded.window_start THEN security_rate_limits.count + 1
    ELSE 1
  END,
  window_start = excluded.window_start
RETURNING count
`;

export async function checkRateLimit(
  db: RateLimitDatabase,
  subject: string,
  secret: string,
  now: number,
  windowMs: number,
  maxRequests: number,
): Promise<RateLimitDecision> {
  if (!Number.isFinite(now) || !Number.isInteger(windowMs) || windowMs < 1) {
    throw new RangeError("Invalid rate-limit window");
  }
  if (!Number.isInteger(maxRequests) || maxRequests < 1) {
    throw new RangeError("Rate-limit maximum must be a positive integer");
  }
  const start = Math.floor(now / windowMs) * windowMs;
  const windowStart = new Date(start).toISOString();
  const rotationWindow = new Date(start).toISOString().slice(0, 10);
  const keyHash = await hashRateLimitSubject(subject, secret, rotationWindow);
  const row = await db
    .prepare(RATE_LIMIT_UPSERT)
    .bind(keyHash, windowStart)
    .first<{ count: number }>();
  if (!row || !Number.isInteger(row.count) || row.count < 1) {
    throw new Error("Rate-limit counter did not return a valid count");
  }
  return {
    allowed: row.count <= maxRequests,
    remaining: Math.max(0, maxRequests - row.count),
    resetAt: start + windowMs,
  };
}
