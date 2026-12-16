import {
  createOpaqueSessionToken,
  hashRecoveryCode,
  hashSessionToken,
  isSessionActive,
  sessionExpiry,
  type SessionLifetime,
} from "../../crypto/src/sessions.js";

interface AuthStatement {
  bind(...values: (string | number | null)[]): AuthStatement;
  run(): Promise<unknown>;
  first<T>(): Promise<T | null>;
}

export interface OwnerAuthDatabase {
  prepare(query: string): AuthStatement;
}

export interface OwnerSession {
  createdAt: number;
  lastActivityAt: number;
  expiresAt: number;
  country: string | null;
  userAgentSummary: string | null;
}

const CREATE_SESSION = `
INSERT INTO owner_sessions (session_hash, created_at, last_seen_at, expires_at, country, user_agent_summary)
VALUES (?, ?, ?, ?, ?, ?)
`;

const SELECT_SESSION = `
SELECT created_at, last_seen_at, expires_at, country, user_agent_summary
FROM owner_sessions
WHERE session_hash = ? AND revoked_at IS NULL
`;

const REFRESH_SESSION = `
UPDATE owner_sessions
SET last_seen_at = ?, expires_at = ?
WHERE session_hash = ? AND revoked_at IS NULL AND expires_at > ?
RETURNING session_hash
`;

const CONSUME_CHALLENGE = `
UPDATE auth_challenges SET used_at = ?
WHERE challenge_hash = ? AND purpose = ? AND expires_at > ? AND used_at IS NULL
RETURNING challenge_hash
`;

const CONSUME_RECOVERY_CODE = `
UPDATE recovery_codes SET used_at = ?
WHERE code_hash = ? AND used_at IS NULL
RETURNING code_hash
`;

export async function createOwnerSession(
  db: OwnerAuthDatabase,
  now = Date.now(),
  metadata: { country?: string | null; userAgentSummary?: string | null } = {},
): Promise<{ token: string; expiresAt: number }> {
  const token = createOpaqueSessionToken();
  const sessionHash = await hashSessionToken(token);
  const lifetime: SessionLifetime = { createdAt: now, lastActivityAt: now };
  const expiresAt = sessionExpiry(lifetime);
  await db
    .prepare(CREATE_SESSION)
    .bind(
      sessionHash,
      new Date(now).toISOString(),
      new Date(now).toISOString(),
      new Date(expiresAt).toISOString(),
      metadata.country?.slice(0, 2) ?? null,
      metadata.userAgentSummary?.slice(0, 100) ?? null,
    )
    .run();
  return { token, expiresAt };
}

export async function touchOwnerSession(
  db: OwnerAuthDatabase,
  token: string,
  now = Date.now(),
): Promise<OwnerSession | null> {
  const sessionHash = await hashSessionToken(token);
  const row = await db.prepare(SELECT_SESSION).bind(sessionHash).first<{
    created_at: string;
    last_seen_at: string;
    expires_at: string;
    country: string | null;
    user_agent_summary: string | null;
  }>();
  if (!row) return null;

  const lifetime = {
    createdAt: Date.parse(row.created_at),
    lastActivityAt: Date.parse(row.last_seen_at),
  };
  const priorExpiry = Date.parse(row.expires_at);
  if (!Number.isFinite(priorExpiry) || priorExpiry <= now || !isSessionActive(lifetime, now))
    return null;

  const expiresAt = sessionExpiry({ ...lifetime, lastActivityAt: now });
  const refreshed = await db
    .prepare(REFRESH_SESSION)
    .bind(
      new Date(now).toISOString(),
      new Date(expiresAt).toISOString(),
      sessionHash,
      new Date(now).toISOString(),
    )
    .first<{ session_hash: string }>();
  if (!refreshed) return null;

  return {
    createdAt: lifetime.createdAt,
    lastActivityAt: now,
    expiresAt,
    country: row.country,
    userAgentSummary: row.user_agent_summary,
  };
}

export async function revokeOwnerSession(
  db: OwnerAuthDatabase,
  token: string,
  now = Date.now(),
): Promise<boolean> {
  const sessionHash = await hashSessionToken(token);
  const result = await db
    .prepare(
      "UPDATE owner_sessions SET revoked_at = ? WHERE session_hash = ? AND revoked_at IS NULL RETURNING session_hash",
    )
    .bind(new Date(now).toISOString(), sessionHash)
    .first<{ session_hash: string }>();
  return result !== null;
}

export async function createAuthChallenge(
  db: OwnerAuthDatabase,
  purpose: "registration" | "authentication" | "step_up" | "recovery",
  now = Date.now(),
): Promise<string> {
  const challenge = createOpaqueSessionToken();
  const challengeHash = await hashSessionToken(challenge);
  await db
    .prepare(
      "INSERT INTO auth_challenges (challenge_hash, purpose, created_at, expires_at) VALUES (?, ?, ?, ?)",
    )
    .bind(
      challengeHash,
      purpose,
      new Date(now).toISOString(),
      new Date(now + 5 * 60_000).toISOString(),
    )
    .run();
  return challenge;
}

export async function consumeAuthChallenge(
  db: OwnerAuthDatabase,
  challenge: string,
  purpose: "registration" | "authentication" | "step_up" | "recovery",
  now = Date.now(),
): Promise<boolean> {
  const challengeHash = await hashSessionToken(challenge);
  const row = await db
    .prepare(CONSUME_CHALLENGE)
    .bind(new Date(now).toISOString(), challengeHash, purpose, new Date(now).toISOString())
    .first<{ challenge_hash: string }>();
  return row !== null;
}

export async function consumeRecoveryCode(
  db: OwnerAuthDatabase,
  code: string,
  pepper: string,
  now = Date.now(),
): Promise<boolean> {
  const codeHash = await hashRecoveryCode(code, pepper);
  const row = await db
    .prepare(CONSUME_RECOVERY_CODE)
    .bind(new Date(now).toISOString(), codeHash)
    .first<{ code_hash: string }>();
  return row !== null;
}
