import { describe, expect, it } from "vitest";
import {
  protectOwnerMutation,
  type OwnerMutationProtectionEnv,
} from "../apps/dash/src/request-protection.js";
import type { RateLimitDatabase } from "../apps/dash/src/rate-limits.js";

class FakeRateLimitDb {
  count = 0;
  prepare() {
    return {
      bind: () => ({
        first: async () => ({ count: ++this.count }),
      }),
    };
  }
}

describe("owner mutation protection", () => {
  it("fails closed on missing origin and configuration", async () => {
    const base: OwnerMutationProtectionEnv = {};
    const request = new Request("https://dash.example.test/api/change", { method: "POST" });
    expect((await protectOwnerMutation(request, base))?.status).toBe(403);
    expect(
      (
        await protectOwnerMutation(
          new Request(request, {
            headers: { origin: "https://dash.example.test", "content-type": "application/json" },
          }),
          { DASH_ORIGIN: "https://dash.example.test" },
        )
      )?.status,
    ).toBe(503);
  });

  it("applies the HMAC-backed request window after CSRF checks", async () => {
    const response = await protectOwnerMutation(
      new Request("https://dash.example.test/api/change", {
        method: "POST",
        headers: {
          origin: "https://dash.example.test",
          "content-type": "application/json",
          "CF-Connecting-IP": "198.51.100.10",
        },
      }),
      {
        DASH_ORIGIN: "https://dash.example.test",
        RATE_LIMIT_SECRET: "s".repeat(32),
        CORE_DB: new FakeRateLimitDb() as unknown as RateLimitDatabase,
      },
    );
    expect(response).toBeNull();
  });
});

