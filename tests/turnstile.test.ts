import { describe, expect, it, vi } from "vitest";
import { verifyTurnstileToken } from "../apps/dash/src/turnstile.js";

describe("Turnstile server-side verification", () => {
  it("posts tokens to Siteverify and enforces the configured host and action", async () => {
    const fetcher = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      expect(init?.method).toBe("POST");
      expect(init?.headers).toMatchObject({ "content-type": "application/x-www-form-urlencoded" });
      expect(String(init?.body)).toContain("secret=local-test-secret");
      expect(String(init?.body)).toContain("response=valid-token");
      return Response.json({ success: true, hostname: "staging.example.test", action: "redeem" });
    });
    expect(
      await verifyTurnstileToken("valid-token", {
        secret: "local-test-secret",
        expectedHostname: "staging.example.test",
        expectedAction: "redeem",
        fetcher,
      }),
    ).toBe(true);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher.mock.calls[0]?.[0]).toBe(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
    );
  });

  it("fails closed for mismatched response data, network errors, and invalid input", async () => {
    const mismatch = async () =>
      Response.json({ success: true, hostname: "wrong.example", action: "redeem" });
    await expect(
      verifyTurnstileToken("token", {
        secret: "secret",
        expectedHostname: "right.example",
        fetcher: mismatch,
      }),
    ).resolves.toBe(false);
    await expect(
      verifyTurnstileToken("token", {
        secret: "secret",
        fetcher: async () => {
          throw new Error("offline");
        },
      }),
    ).resolves.toBe(false);
    await expect(verifyTurnstileToken("", { secret: "secret" })).resolves.toBe(false);
    await expect(verifyTurnstileToken("x".repeat(2049), { secret: "secret" })).resolves.toBe(false);
  });
});
