import { describe, expect, it } from "vitest";
import { authorizeDashboardRequest, serviceTokenMayCall } from "../apps/dash/src/auth.js";

const ids = new Set(["ci-staging-client"]);

describe("service-token route policy", () => {
  it("allows the configured client only on its exact operations routes", () => {
    expect(serviceTokenMayCall("GET", "/api/health", "ci-staging-client", ids)).toBe(true);
    expect(serviceTokenMayCall("POST", "/api/ops/backup-runs", "ci-staging-client", ids)).toBe(
      true,
    );
    expect(serviceTokenMayCall("POST", "/api/ops/restore-drills", "ci-staging-client", ids)).toBe(
      true,
    );
  });

  it("rejects unlisted routes, wrong methods and unknown clients", () => {
    expect(serviceTokenMayCall("GET", "/api/owner", "ci-staging-client", ids)).toBe(false);
    expect(serviceTokenMayCall("GET", "/api/ops/backup-runs", "ci-staging-client", ids)).toBe(
      false,
    );
    expect(serviceTokenMayCall("GET", "/api/health", "ci-production-client", ids)).toBe(false);
  });

  it("fails closed when Access is not configured", async () => {
    const result = await authorizeDashboardRequest(
      new Request("https://dash.example.test/api/health"),
      {},
    );
    expect(result).toEqual({
      authorized: false,
      status: 503,
      reason: "Dashboard authentication is not configured",
    });
  });
});

