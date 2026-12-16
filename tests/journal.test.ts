import { describe, expect, it } from "vitest";
import { createJournalEntry, type JournalCiphertextInput } from "../packages/db/src/journal.js";
import type { CoreDatabase } from "../packages/db/src/dashboard-core.js";

class FakeDb {
  values: (string | number | null)[] = [];
  prepare(_query: string) {
    return {
      bind: (...values: (string | number | null)[]) => {
        this.values = values;
        return {
          bind: (...next: (string | number | null)[]) => {
            this.values = next;
            return { run: async () => undefined, all: async <T>() => ({ results: [] as T[] }) };
          },
          run: async () => undefined,
          all: async <T>() => ({ results: [] as T[] }),
        };
      },
      run: async () => undefined,
      all: async <T>() => ({ results: [] as T[] }),
    };
  }
}

const field = (name: string, plaintext = "ciphertext") => ({
  iv: "iv",
  ciphertext: plaintext,
  aad: `item|journal|1|${name}`,
});

describe("ciphertext-only journal service", () => {
  it("stores envelopes and never accepts plaintext journal fields", async () => {
    const db = new FakeDb();
    const input: JournalCiphertextInput = {
      title: field("title", "encrypted-title"),
      body: field("body", "encrypted-body"),
      entryDate: "2026-12-16",
    };
    await createJournalEntry(db as unknown as CoreDatabase, input);
    expect(String(db.values[1])).toContain("encrypted-title");
    expect(String(db.values[2])).toContain("encrypted-body");
    await expect(
      createJournalEntry(db as unknown as CoreDatabase, {
        ...input,
        title: { iv: "", ciphertext: "plain", aad: "" },
      }),
    ).rejects.toThrow();
  });
});

