CREATE TABLE journal_entries (
  id TEXT PRIMARY KEY NOT NULL,
  title_ciphertext TEXT NOT NULL,
  body_ciphertext TEXT NOT NULL,
  entry_date TEXT NOT NULL,
  mood_ciphertext TEXT,
  tags_ciphertext TEXT,
  key_version INTEGER NOT NULL DEFAULT 1 CHECK (key_version >= 1),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  archived_at TEXT
);
CREATE INDEX journal_entries_date_idx ON journal_entries (entry_date);

