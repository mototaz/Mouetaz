import { describe, expect, it } from "vitest";
import { decryptField, encryptField, importAccountKey } from "../packages/crypto/src/envelope.js";

describe("browser encryption envelopes", () => {
  it("round-trips AES-GCM fields with item-bound AAD", async () => {
    const key = await importAccountKey(new Uint8Array(32).fill(7));
    const encrypted = await encryptField(
      "sample journal text",
      key,
      "item-1",
      "journal",
      1,
      "body",
    );
    expect(encrypted.aad).toBe("item-1|journal|1|body");
    expect(encrypted.ciphertext).not.toContain("sample journal text");
    await expect(decryptField(encrypted, key)).resolves.toBe("sample journal text");
    await expect(
      decryptField({ ...encrypted, aad: "item-2|journal|1|body" }, key),
    ).rejects.toThrow();
  });

  it("rejects non-256-bit account keys", async () => {
    await expect(importAccountKey(new Uint8Array(16))).rejects.toThrow("256 bits");
  });
});

