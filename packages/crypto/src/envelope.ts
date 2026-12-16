export interface EncryptedField {
  iv: string;
  ciphertext: string;
  aad: string;
}

function encode(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/u, "");
}

function decode(value: string): Uint8Array {
  const normalized = value.replaceAll("-", "+").replaceAll("_", "/");
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=");
  return Uint8Array.from(atob(padded), (character) => character.charCodeAt(0));
}

export async function importAccountKey(rawKey: Uint8Array): Promise<CryptoKey> {
  if (rawKey.length !== 32) throw new RangeError("Account key must be 256 bits");
  return crypto.subtle.importKey(
    "raw",
    rawKey.slice().buffer as ArrayBuffer,
    { name: "AES-GCM" },
    false,
    ["encrypt", "decrypt"],
  );
}

export async function encryptField(
  plaintext: string,
  key: CryptoKey,
  itemId: string,
  type: string,
  keyVersion: number,
  fieldName: string,
): Promise<EncryptedField> {
  if (!Number.isInteger(keyVersion) || keyVersion < 1) throw new RangeError("Invalid key version");
  const aad = `${itemId}|${type}|${keyVersion}|${fieldName}`;
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt(
      {
        name: "AES-GCM",
        iv: iv.slice().buffer as ArrayBuffer,
        additionalData: new TextEncoder().encode(aad),
      },
      key,
      new TextEncoder().encode(plaintext),
    ),
  );
  return { iv: encode(iv), ciphertext: encode(ciphertext), aad };
}

export async function decryptField(value: EncryptedField, key: CryptoKey): Promise<string> {
  const plaintext = await crypto.subtle.decrypt(
    {
      name: "AES-GCM",
      iv: decode(value.iv).slice().buffer as ArrayBuffer,
      additionalData: new TextEncoder().encode(value.aad),
    },
    key,
    decode(value.ciphertext).slice().buffer as ArrayBuffer,
  );
  return new TextDecoder().decode(plaintext);
}

