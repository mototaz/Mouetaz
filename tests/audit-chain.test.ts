import { describe, expect, it } from "vitest";
import {
  AUDIT_GENESIS_HASH,
  hashAuditEvent,
  verifyAuditChain,
  type AuditEvent,
  type AuditRecord,
} from "../packages/crypto/src/audit-chain.js";

async function chain(events: AuditEvent[]): Promise<AuditRecord[]> {
  let previousHash = AUDIT_GENESIS_HASH;
  const records: AuditRecord[] = [];
  for (const [index, event] of events.entries()) {
    const rowHash = await hashAuditEvent(previousHash, event);
    records.push({ ...event, seq: index + 1, prev_hash: previousHash, row_hash: rowHash });
    previousHash = rowHash;
  }
  return records;
}

describe("audit hash chain", () => {
  it("canonicalizes object key order and verifies appended rows", async () => {
    const event = {
      at: "2026-12-15T12:00:00.000Z",
      actor: "owner",
      action: "login",
      target: "account",
      detail: { z: 2, a: 1 },
    };
    const reordered = { ...event, detail: { a: 1, z: 2 } };
    expect(await hashAuditEvent(AUDIT_GENESIS_HASH, event)).toBe(
      await hashAuditEvent(AUDIT_GENESIS_HASH, reordered),
    );
    expect(await verifyAuditChain(await chain([event, { ...event, action: "logout" }]))).toBe(true);
  });

  it("rejects modified events and broken sequence links", async () => {
    const records = await chain([
      {
        at: "2026-12-15T12:00:00.000Z",
        actor: "owner",
        action: "login",
        target: "account",
        detail: {},
      },
    ]);
    expect(await verifyAuditChain([{ ...records[0]!, action: "delete" }])).toBe(false);
    expect(await verifyAuditChain([{ ...records[0]!, seq: 4 }])).toBe(false);
  });
});

