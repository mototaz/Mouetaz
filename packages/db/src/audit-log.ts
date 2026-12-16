import {
  AUDIT_GENESIS_HASH,
  hashAuditEvent,
  type AuditEvent,
  type AuditRecord,
} from "../../crypto/src/audit-chain.js";

interface AuditBoundStatement {
  first<T>(): Promise<T | null>;
  run(): Promise<unknown>;
}

interface AuditStatement {
  bind(...values: (string | number)[]): AuditBoundStatement;
}

export interface AuditDatabase {
  prepare(query: string): AuditStatement;
}

const SELECT_TAIL = "SELECT seq, row_hash FROM audit_log ORDER BY seq DESC LIMIT 1";
const INSERT_ROW = `
INSERT INTO audit_log (at, actor, action, target, detail_json, prev_hash, row_hash)
VALUES (?, ?, ?, ?, ?, ?, ?)
`;

let appendTail: Promise<void> = Promise.resolve();

export function appendAuditEvent(db: AuditDatabase, event: AuditEvent): Promise<AuditRecord> {
  const operation = appendTail.then(async () => {
    const tail = await db.prepare(SELECT_TAIL).bind().first<{ seq: number; row_hash: string }>();
    const previousHash = tail?.row_hash ?? AUDIT_GENESIS_HASH;
    const record: AuditRecord = {
      ...event,
      seq: (tail?.seq ?? 0) + 1,
      prev_hash: previousHash,
      row_hash: await hashAuditEvent(previousHash, event),
    };
    await db
      .prepare(INSERT_ROW)
      .bind(
        record.at,
        record.actor,
        record.action,
        record.target,
        JSON.stringify(record.detail),
        record.prev_hash,
        record.row_hash,
      )
      .run();
    return record;
  });
  appendTail = operation.then(
    () => undefined,
    () => undefined,
  );
  return operation;
}

