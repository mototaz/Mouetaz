import { describe, expect, it } from "vitest";
import { appendAuditEvent, type AuditDatabase } from "../packages/db/src/audit-log.js";

class MemoryAuditDatabase implements AuditDatabase {
  readonly rows: Array<Record<string, string | number>> = [];
  prepare(query: string) {
    return {
      bind: (...values: (string | number)[]) => ({
        first: async <T>() =>
          query.includes("ORDER BY")
            ? ((this.rows.at(-1)
                ? { seq: this.rows.at(-1)!.seq, row_hash: this.rows.at(-1)!.row_hash }
                : null) as T | null)
            : null,
        run: async () => {
          if (query.includes("INSERT")) {
            this.rows.push({
              seq: this.rows.length + 1,
              row_hash: String(values.at(-1)),
            });
          }
        },
      }),
    };
  }
}

describe("serialized audit append", () => {
  it("keeps concurrent local appends linked", async () => {
    const db = new MemoryAuditDatabase();
    const [first, second] = await Promise.all([
      appendAuditEvent(db, {
        at: "2026-12-16T00:00:00.000Z",
        actor: "owner",
        action: "login",
        target: "account",
        detail: {},
      }),
      appendAuditEvent(db, {
        at: "2026-12-16T00:00:01.000Z",
        actor: "owner",
        action: "step_up",
        target: "account",
        detail: {},
      }),
    ]);
    expect(first.seq).toBe(1);
    expect(second.seq).toBe(2);
    expect(second.prev_hash).toBe(first.row_hash);
  });
});

