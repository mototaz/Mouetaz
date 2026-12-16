import type { EncryptedField } from "../../crypto/src/envelope.js";
import type { CoreDatabase } from "./dashboard-core.js";

export interface JournalCiphertextInput {
  title: EncryptedField;
  body: EncryptedField;
  entryDate: string;
  mood?: EncryptedField | null;
  tags?: EncryptedField | null;
}

function id(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/u, "");
}

function envelope(value: EncryptedField, field: string): string {
  if (
    !value ||
    typeof value.iv !== "string" ||
    typeof value.ciphertext !== "string" ||
    typeof value.aad !== "string"
  ) {
    throw new RangeError(`Invalid encrypted ${field}`);
  }
  if (!value.iv || !value.ciphertext || !value.aad.endsWith(`|journal|1|${field}`)) {
    throw new RangeError(`Invalid encrypted ${field}`);
  }
  return JSON.stringify(value);
}

export async function createJournalEntry(
  db: CoreDatabase,
  input: JournalCiphertextInput,
  now = new Date().toISOString(),
): Promise<string> {
  if (!/^\d{4}-\d{2}-\d{2}$/u.test(input.entryDate)) throw new RangeError("Invalid journal date");
  const itemId = id();
  await db
    .prepare(
      "INSERT INTO journal_entries (id, title_ciphertext, body_ciphertext, entry_date, mood_ciphertext, tags_ciphertext, key_version, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
    )
    .bind(
      itemId,
      envelope(input.title, "title"),
      envelope(input.body, "body"),
      input.entryDate,
      input.mood ? envelope(input.mood, "mood") : null,
      input.tags ? envelope(input.tags, "tags") : null,
      1,
      now,
      now,
    )
    .run();
  return itemId;
}

