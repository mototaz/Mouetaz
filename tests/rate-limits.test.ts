import { describe, expect, it } from "vitest";
import {
  checkRateLimit,
  RATE_LIMIT_UPSERT,
  type RateLimitDatabase,
  type RateLimitStatement,
} from "../apps/dash/src/rate-limits.js";
import { hashRateLimitSubject } from "../packages/crypto/src/rate-limit.js";

class MemoryRateLimitStatement implements RateLimitStatement {
  private keyHash = "";
  private windowStart = "";

  constructor(private readonly counters: Map<string, { windowStart: string; count: number }>) {}

  bind(...values: (string | number)[]): RateLimitStatement {
    this.keyHash = String(values[0]);
    this.windowStart = String(values[1]);
    return this;
  }

  async first<T>(): Promise<T | null> {
    const current = this.counters.get(this.keyHash);
    const next =
      !current || current.windowStart !== this.windowStart
        ? { windowStart: this.windowStart, count: 1 }
        : { windowStart: this.windowStart, count: current.count + 1 };
    this.counters.set(this.keyHash, next);
    return { count: next.count } as T;
  }
}

class MemoryRateLimitDatabase implements RateLimitDatabase {
  readonly counters = new Map<string, { windowStart: string; count: number }>();

  prepare(query: string): RateLimitStatement {
    if (query !== RATE_LIMIT_UPSERT) throw new Error("Unexpected SQL");
    return new MemoryRateLimitStatement(this.counters);
  }
}

describe("privacy-preserving rate limits", () => {
  it("stores only an HMAC digest and rotates it by day", async () => {
    const secret = "s".repeat(32);
    const key = await hashRateLimitSubject("198.51.100.10", secret, "2026-12-15");
    expect(key).toMatch(/^[A-Za-z0-9_-]{43}$/u);
    expect(key).not.toContain("198.51.100.10");
    expect(await hashRateLimitSubject("198.51.100.10", secret, "2026-12-16")).not.toBe(key);
    expect(await hashRateLimitSubject("198.51.100.10", "t".repeat(32), "2026-12-15")).not.toBe(key);
  });

  it("increments atomically within a window and resets in the next window", async () => {
    const db = new MemoryRateLimitDatabase();
    const now = 1_800_000_000_000;
    const options = [db, "short-lived-test-subject", "s".repeat(32), now, 60_000, 2] as const;
    expect(await checkRateLimit(...options)).toMatchObject({
      allowed: true,
      remaining: 1,
      resetAt: 1_800_000_060_000,
    });
    expect(await checkRateLimit(...options)).toMatchObject({ allowed: true, remaining: 0 });
    expect(await checkRateLimit(...options)).toMatchObject({ allowed: false, remaining: 0 });
    expect(
      await checkRateLimit(db, options[1], options[2], now + 60_000, options[4], options[5]),
    ).toMatchObject({
      allowed: true,
      remaining: 1,
    });
  });
});
