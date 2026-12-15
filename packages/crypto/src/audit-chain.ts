export interface AuditEvent {
  at: string;
  actor: string;
  action: string;
  target: string;
  detail: Record<string, unknown>;
}

export interface AuditRecord extends AuditEvent {
  seq: number;
  prev_hash: string;
  row_hash: string;
}

export const AUDIT_GENESIS_HASH = "0".repeat(64);

function canonicalValue(value: unknown): string {
  if (value === null || typeof value === "string" || typeof value === "boolean") {
    return JSON.stringify(value);
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new TypeError("Audit detail numbers must be finite");
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) return `[${value.map(canonicalValue).join(",")}]`;
  if (typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, entry]) => entry !== undefined)
      .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0));
    return `{${entries.map(([key, entry]) => `${JSON.stringify(key)}:${canonicalValue(entry)}`).join(",")}}`;
  }
  throw new TypeError("Audit details must contain JSON values only");
}

export function canonicalAuditEvent(event: AuditEvent): string {
  return canonicalValue({
    action: event.action,
    actor: event.actor,
    at: event.at,
    detail: event.detail,
    target: event.target,
  });
}

export async function hashAuditEvent(previousHash: string, event: AuditEvent): Promise<string> {
  const payload = new TextEncoder().encode(`${previousHash}${canonicalAuditEvent(event)}`);
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", payload));
  let binary = "";
  for (const byte of digest) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/u, "");
}

export async function verifyAuditChain(records: readonly AuditRecord[]): Promise<boolean> {
  let previousHash = AUDIT_GENESIS_HASH;
  let priorSequence = 0;
  for (const record of records) {
    if (
      !Number.isInteger(record.seq) ||
      record.seq !== priorSequence + 1 ||
      record.prev_hash !== previousHash
    )
      return false;
    const expectedHash = await hashAuditEvent(previousHash, record);
    if (record.row_hash !== expectedHash) return false;
    previousHash = record.row_hash;
    priorSequence = record.seq;
  }
  return true;
}

