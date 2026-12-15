import { describe, expect, it } from "vitest";
import {
  createOpaqueSessionToken,
  hashRecoveryCode,
  hashSessionToken,
  isSessionActive,
  sessionCookie,
  sessionExpiry,
} from "../packages/crypto/src/sessions.js";

describe("session and recovery primitives", () => {
  it("creates a high-entropy opaque token and stores only its stable digest", async () => {
    const token = createOpaqueSessionToken();

    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/u);
    expect(await hashSessionToken(token)).toHaveLength(43);
    expect(await hashSessionToken(token)).toBe(await hashSessionToken(token));
    expect(await hashSessionToken(token)).not.toBe(token);
  });

  it("uses the earlier of the idle and absolute expiry limits", () => {
    const start = 1_800_000_000_000;
    expect(sessionExpiry({ createdAt: start, lastActivityAt: start })).toBe(start + 15 * 60_000);
    expect(sessionExpiry({ createdAt: start, lastActivityAt: start + 7.9 * 60 * 60_000 })).toBe(
      start + 8 * 60 * 60_000,
    );
    expect(
      isSessionActive({ createdAt: start, lastActivityAt: start }, start + 15 * 60_000 - 1),
    ).toBe(true);
    expect(isSessionActive({ createdAt: start, lastActivityAt: start }, start + 15 * 60_000)).toBe(
      false,
    );
  });

  it("hashes normalized recovery codes with a secret pepper", async () => {
    const pepper = "x".repeat(32);
    expect(await hashRecoveryCode(" abcd-1234 ", pepper)).toBe(
      await hashRecoveryCode("ABCD-1234", pepper),
    );
    expect(await hashRecoveryCode("ABCD-1234", pepper)).not.toBe(
      await hashRecoveryCode("ABCD-1234", "y".repeat(32)),
    );
    await expect(hashRecoveryCode("ABCD-1234", "short")).rejects.toThrow("at least 32 characters");
  });

  it("sets a host-only, secure, HTTP-only, strict session cookie", () => {
    const token = createOpaqueSessionToken();
    expect(sessionCookie(token, 900)).toBe(
      `__Host-mz_s=${token}; Max-Age=900; Path=/; Secure; HttpOnly; SameSite=Strict`,
    );
    expect(() => sessionCookie("invalid", 900)).toThrow("Invalid session token");
    expect(() => sessionCookie(token, 0)).toThrow("Invalid session lifetime");
  });
});

