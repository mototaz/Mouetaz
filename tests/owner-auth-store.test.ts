import { describe, expect, it } from "vitest";
import {
  consumeAuthChallenge,
  consumeRecoveryCode,
  createOwnerPasskey,
  createAuthChallenge,
  createOwnerSession,
  touchOwnerSession,
  findOwnerPasskey,
  recordOwnerPasskeyUse,
  markOwnerSessionStepUp,
  hasRecentOwnerStepUp,
  type OwnerAuthDatabase,
} from "../packages/db/src/owner-auth.js";
import { hashRecoveryCode, hashSessionToken } from "../packages/crypto/src/sessions.js";

class FakeAuthDatabase implements OwnerAuthDatabase {
  readonly calls: Array<{ query: string; values: (string | number | null)[] }> = [];
  readonly firstResults: unknown[] = [];

  prepare(query: string) {
    const call = { query, values: [] as (string | number | null)[] };
    this.calls.push(call);
    return {
      bind: (...values: (string | number | null)[]) => {
        call.values = values;
        return this.prepareStatement(call);
      },
      run: async () => undefined,
      first: async <T>() => (this.firstResults.shift() as T | null | undefined) ?? null,
    };
  }

  private prepareStatement(call: { query: string; values: (string | number | null)[] }) {
    return {
      bind: (...values: (string | number | null)[]) => {
        call.values = values;
        return this.prepareStatement(call);
      },
      run: async () => undefined,
      first: async <T>() => (this.firstResults.shift() as T | null | undefined) ?? null,
    };
  }
}

describe("owner auth D1 operations", () => {
  it("creates random sessions and persists only the token digest", async () => {
    const db = new FakeAuthDatabase();
    const now = 1_800_000_000_000;
    const { token, expiresAt } = await createOwnerSession(db, now, {
      country: "GB-extra",
      userAgentSummary: "u".repeat(120),
    });

    expect(await hashSessionToken(token)).toBe(db.calls[0]?.values[0]);
    expect(db.calls[0]?.values).not.toContain(token);
    expect(db.calls[0]?.values[4]).toBe("GB");
    expect(String(db.calls[0]?.values[5])).toHaveLength(100);
    expect(expiresAt).toBe(now + 15 * 60_000);
  });

  it("refreshes idle expiry while preserving the absolute eight-hour cap", async () => {
    const db = new FakeAuthDatabase();
    const now = 1_800_000_000_000;
    const token = "t".repeat(43);
    db.firstResults.push(
      {
        created_at: new Date(now).toISOString(),
        last_seen_at: new Date(now).toISOString(),
        expires_at: new Date(now + 15 * 60_000).toISOString(),
        country: "GB",
        user_agent_summary: "browser",
      },
      { session_hash: await hashSessionToken(token) },
    );

    const session = await touchOwnerSession(db, token, now + 10 * 60_000);
    expect(session?.expiresAt).toBe(now + 25 * 60_000);
    expect(db.calls[1]?.values[2]).toBe(await hashSessionToken(token));
    expect(db.calls[1]?.query).toContain("expires_at > ?");
  });

  it("stores challenges and recovery codes only as hashes and consumes each once", async () => {
    const db = new FakeAuthDatabase();
    const now = 1_800_000_000_000;
    const challenge = await createAuthChallenge(db, "registration", now);
    expect(db.calls[0]?.values[0]).toBe(await hashSessionToken(challenge));
    expect(db.calls[0]?.values).not.toContain(challenge);
    expect(db.calls[0]?.values[3]).toBe(new Date(now + 5 * 60_000).toISOString());

    db.firstResults.push({ challenge_hash: "consumed" }, null);
    expect(await consumeAuthChallenge(db, challenge, "registration", now + 1)).toBe(true);
    expect(await consumeAuthChallenge(db, challenge, "registration", now + 2)).toBe(false);
    expect(db.calls[1]?.query).toContain("used_at IS NULL");

    const pepper = "p".repeat(32);
    db.firstResults.push({ code_hash: "consumed" });
    expect(await consumeRecoveryCode(db, " code-1 ", pepper, now)).toBe(true);
    expect(db.calls[3]?.values[1]).toBe(await hashRecoveryCode("CODE-1", pepper));
    expect(db.calls[3]?.values).not.toContain("code-1");
  });

  it("persists passkey metadata without private material and advances counters", async () => {
    const db = new FakeAuthDatabase();
    const now = 1_800_000_000_000;
    await createOwnerPasskey(db, {
      credentialId: "credential-1",
      publicKey: "public-key-bytes",
      signCount: 4,
      transports: ["internal"],
      backupEligible: true,
      backupState: false,
      nickname: "  ".repeat(50),
      createdAt: now,
    });
    expect(db.calls[0]?.values).not.toContain("private-key");
    expect(db.calls[0]?.values[3]).toBe('["internal"]');
    expect(db.calls[0]?.values[4]).toBe(1);

    db.firstResults.push({
      credential_id: "credential-1",
      public_key: "public-key-bytes",
      sign_count: 4,
      transports_json: '["internal"]',
      backup_eligible: 1,
      backup_state: 0,
      nickname: "laptop",
      created_at: new Date(now).toISOString(),
      last_used_at: null,
    });
    expect(await findOwnerPasskey(db, "credential-1")).toMatchObject({
      credentialId: "credential-1",
      signCount: 4,
      backupEligible: true,
    });

    db.firstResults.push({ credential_id: "credential-1" });
    expect(await recordOwnerPasskeyUse(db, "credential-1", 5, now + 1)).toBe(true);
    expect(db.calls[2]?.query).toContain("sign_count < ?");
  });

  it("limits step-up state to a live session and a short lifetime", async () => {
    const db = new FakeAuthDatabase();
    const now = 1_800_000_000_000;
    db.firstResults.push({ session_hash: "session" });
    expect(await markOwnerSessionStepUp(db, "s".repeat(43), now)).toBe(true);
    expect(db.calls[0]?.query).toContain("step_up_at");

    db.firstResults.push({ step_up_at: new Date(now).toISOString() });
    expect(await hasRecentOwnerStepUp(db, "s".repeat(43), now + 1)).toBe(true);
    db.firstResults.push({ step_up_at: new Date(now - 5 * 60_000).toISOString() });
    expect(await hasRecentOwnerStepUp(db, "s".repeat(43), now)).toBe(false);
  });
});

