import { describe, expect, it } from "vitest";
import {
  applySecurityHeaders,
  createSecurityNonce,
  isCsrfSafeRequest,
} from "../apps/dash/src/security.js";

describe("dashboard request protections", () => {
  it("checks origin and JSON content type for state-changing requests", () => {
    expect(
      isCsrfSafeRequest(
        new Request("https://dash.example.test/api/me"),
        "https://dash.example.test",
      ),
    ).toBe(true);
    expect(
      isCsrfSafeRequest(
        new Request("https://dash.example.test/api/me", {
          method: "POST",
          headers: {
            origin: "https://dash.example.test",
            "content-type": "application/json; charset=utf-8",
          },
        }),
        "https://dash.example.test",
      ),
    ).toBe(true);
    expect(
      isCsrfSafeRequest(
        new Request("https://dash.example.test/api/me", {
          method: "POST",
          headers: { origin: "https://evil.example", "content-type": "application/json" },
        }),
        "https://dash.example.test",
      ),
    ).toBe(false);
    expect(
      isCsrfSafeRequest(
        new Request("https://dash.example.test/api/me", {
          method: "POST",
          headers: { origin: "https://dash.example.test", "content-type": "text/plain" },
        }),
        "https://dash.example.test",
      ),
    ).toBe(false);
  });

  it("adds nonce-based CSP and defensive headers", async () => {
    const nonce = createSecurityNonce();
    expect(nonce).toMatch(/^[A-Za-z0-9_-]+$/u);
    const response = applySecurityHeaders(Response.json({ ok: true }), nonce);
    const policy = response.headers.get("content-security-policy");
    expect(policy).toContain(`'nonce-${nonce}'`);
    expect(policy).toContain("object-src 'none'");
    expect(response.headers.get("strict-transport-security")).toBe(
      "max-age=63072000; includeSubDomains",
    );
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("x-robots-tag")).toBe("noindex");
    expect(await response.json()).toEqual({ ok: true });
  });
});

