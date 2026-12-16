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

export interface OwnerPasskey {
  credentialId: string;
  publicKey: string;
  signCount: number;
  transports: string[];
  backupEligible: boolean;
  backupState: boolean;
  nickname?: string | null;
  createdAt: number;
  lastUsedAt?: number | null;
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

const INSERT_PASSKEY = `
INSERT INTO owner_passkeys
  (credential_id, public_key, sign_count, transports_json, backup_eligible, backup_state, nickname, created_at)
VALUES (?, ?, ?, ?, ?, ?, ?, ?)
`;

const SELECT_PASSKEY = `
SELECT credential_id, public_key, sign_count, transports_json, backup_eligible, backup_state,
       nickname, created_at, last_used_at
FROM owner_passkeys
WHERE credential_id = ? AND revoked_at IS NULL
`;

const UPDATE_PASSKEY_USAGE = `
UPDATE owner_passkeys
SET sign_count = ?, last_used_at = ?
WHERE credential_id = ? AND revoked_at IS NULL AND (sign_count < ? OR (sign_count = 0 AND ? = 0))
RETURNING credential_id
`;

export async function createOwnerPasskey(
  db: OwnerAuthDatabase,
  passkey: OwnerPasskey,
): Promise<void> {
  if (!passkey.credentialId || !passkey.publicKey || !Number.isInteger(passkey.signCount)) {
    throw new RangeError("Invalid passkey record");
  }
  if (!Array.isArray(passkey.transports) || passkey.transports.some((item) => !item)) {
    throw new RangeError("Invalid passkey transports");
  }
  await db
    .prepare(INSERT_PASSKEY)
    .bind(
      passkey.credentialId,
      passkey.publicKey,
      passkey.signCount,
      JSON.stringify(passkey.transports),
      passkey.backupEligible ? 1 : 0,
      passkey.backupState ? 1 : 0,
      passkey.nickname?.slice(0, 80) ?? null,
      new Date(passkey.createdAt).toISOString(),
    )
    .run();
}

export async function findOwnerPasskey(
  db: OwnerAuthDatabase,
  credentialId: string,
): Promise<OwnerPasskey | null> {
  const row = await db.prepare(SELECT_PASSKEY).bind(credentialId).first<{
    credential_id: string;
    public_key: string;
    sign_count: number;
    transports_json: string;
    backup_eligible: number;
    backup_state: number;
    nickname: string | null;
    created_at: string;
    last_used_at: string | null;
  }>();
  if (!row) return null;
  let transports: unknown;
  try {
    transports = JSON.parse(row.transports_json);
  } catch {
    return null;
  }
  if (!Array.isArray(transports) || transports.some((item) => typeof item !== "string"))
    return null;
  return {
    credentialId: row.credential_id,
    publicKey: row.public_key,
    signCount: row.sign_count,
    transports,
    backupEligible: row.backup_eligible === 1,
    backupState: row.backup_state === 1,
    nickname: row.nickname,
    createdAt: Date.parse(row.created_at),
    lastUsedAt: row.last_used_at ? Date.parse(row.last_used_at) : null,
  };
}

export async function recordOwnerPasskeyUse(
  db: OwnerAuthDatabase,
  credentialId: string,
  signCount: number,
  now = Date.now(),
): Promise<boolean> {
  if (!Number.isInteger(signCount) || signCount < 0)
    throw new RangeError("Invalid passkey counter");
  const row = await db
    .prepare(UPDATE_PASSKEY_USAGE)
    .bind(signCount, new Date(now).toISOString(), credentialId, signCount, signCount)
    .first<{ credential_id: string }>();
  return row !== null;
}

export async function markOwnerSessionStepUp(
  db: OwnerAuthDatabase,
  token: string,
  now = Date.now(),
): Promise<boolean> {
  const sessionHash = await hashSessionToken(token);
  const row = await db
    .prepare(
      "UPDATE owner_sessions SET step_up_at = ? WHERE session_hash = ? AND revoked_at IS NULL AND expires_at > ? RETURNING session_hash",
    )
    .bind(new Date(now).toISOString(), sessionHash, new Date(now).toISOString())
    .first<{ session_hash: string }>();
  return row !== null;
}

export async function hasRecentOwnerStepUp(
  db: OwnerAuthDatabase,
  token: string,
  now = Date.now(),
  maxAgeMs = 5 * 60_000,
): Promise<boolean> {
  if (!Number.isInteger(maxAgeMs) || maxAgeMs < 1) throw new RangeError("Invalid step-up lifetime");
  const sessionHash = await hashSessionToken(token);
  const row = await db
    .prepare(
      "SELECT step_up_at FROM owner_sessions WHERE session_hash = ? AND revoked_at IS NULL AND expires_at > ?",
    )
    .bind(sessionHash, new Date(now).toISOString())
    .first<{ step_up_at: string | null }>();
  if (!row?.step_up_at) return false;
  const steppedUpAt = Date.parse(row.step_up_at);
  return Number.isFinite(steppedUpAt) && steppedUpAt <= now && now - steppedUpAt < maxAgeMs;
}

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

