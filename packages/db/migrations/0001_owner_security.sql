-- Owner authentication and audit foundations. Never store raw passkey challenges,
-- session tokens, recovery codes, IP addresses, or WebAuthn credentials here.
CREATE TABLE owner_passkeys (
  credential_id TEXT PRIMARY KEY NOT NULL,
  public_key TEXT NOT NULL,
  sign_count INTEGER NOT NULL DEFAULT 0 CHECK (sign_count >= 0),
  transports_json TEXT NOT NULL DEFAULT '[]',
  backup_eligible INTEGER NOT NULL DEFAULT 0 CHECK (backup_eligible IN (0, 1)),
  backup_state INTEGER NOT NULL DEFAULT 0 CHECK (backup_state IN (0, 1)),
  nickname TEXT,
  created_at TEXT NOT NULL,
  last_used_at TEXT,
  revoked_at TEXT
);

CREATE TABLE owner_sessions (
  session_hash TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  last_seen_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  country TEXT,
  user_agent_summary TEXT,
  revoked_at TEXT
);
CREATE INDEX owner_sessions_expiry_idx ON owner_sessions (expires_at);

CREATE TABLE auth_challenges (
  challenge_hash TEXT PRIMARY KEY NOT NULL,
  purpose TEXT NOT NULL CHECK (purpose IN ('registration', 'authentication', 'step_up', 'recovery')),
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  used_at TEXT
);
CREATE INDEX auth_challenges_expiry_idx ON auth_challenges (expires_at);

CREATE TABLE recovery_codes (
  code_hash TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  used_at TEXT
);

CREATE TABLE auth_failures (
  subject_hash TEXT NOT NULL,
  occurred_at TEXT NOT NULL
);
CREATE INDEX auth_failures_subject_time_idx ON auth_failures (subject_hash, occurred_at);

CREATE TABLE security_rate_limits (
  key_hash TEXT PRIMARY KEY NOT NULL,
  window_start TEXT NOT NULL,
  count INTEGER NOT NULL CHECK (count >= 0)
);

CREATE TABLE audit_log (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  at TEXT NOT NULL,
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  target TEXT NOT NULL,
  detail_json TEXT NOT NULL,
  prev_hash TEXT NOT NULL,
  row_hash TEXT NOT NULL UNIQUE
);
CREATE TRIGGER audit_log_no_update
BEFORE UPDATE ON audit_log
BEGIN
  SELECT RAISE(ABORT, 'audit_log is append-only');
END;
CREATE TRIGGER audit_log_no_delete
BEFORE DELETE ON audit_log
BEGIN
  SELECT RAISE(ABORT, 'audit_log is append-only');
END;

