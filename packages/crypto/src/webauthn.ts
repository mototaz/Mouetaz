export interface WebAuthnClientData {
  type: string;
  challenge: string;
  origin: string;
}

export interface WebAuthnAssertionInput {
  clientDataJson: string;
  authenticatorData: string;
  signature: string;
  publicKeySpki: string;
  expectedChallenge: string;
  expectedOrigin: string;
  expectedRpId: string;
  requireUserVerification?: boolean;
}

export interface WebAuthnAssertionResult {
  signCount: number;
  userVerified: boolean;
}

export interface WebAuthnRegistrationInput {
  clientDataJson: string;
  authenticatorData: string;
  expectedChallenge: string;
  expectedOrigin: string;
  expectedRpId: string;
  requireUserVerification?: boolean;
}

const textDecoder = new TextDecoder();

function decodeBase64Url(value: string): Uint8Array {
  const normalized = value.replaceAll("-", "+").replaceAll("_", "/");
  if (!/^[A-Za-z0-9+/]*={0,2}$/u.test(normalized)) throw new Error("Malformed WebAuthn encoding");
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=");
  let binary: string;
  try {
    binary = atob(padded);
  } catch {
    throw new Error("Malformed WebAuthn encoding");
  }
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

function encodeBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/u, "");
}

async function digest(bytes: Uint8Array): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", bytes.slice().buffer as ArrayBuffer));
}

function equalBytes(left: Uint8Array, right: Uint8Array): boolean {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) difference |= left[index]! ^ right[index]!;
  return difference === 0;
}

function parseClientData(
  value: string,
  expectedType: "webauthn.create" | "webauthn.get",
  challenge: string,
  origin: string,
): WebAuthnClientData {
  let data: WebAuthnClientData;
  try {
    data = JSON.parse(textDecoder.decode(decodeBase64Url(value))) as WebAuthnClientData;
  } catch {
    throw new Error("Malformed WebAuthn client data");
  }
  if (data.type !== expectedType || data.challenge !== challenge || data.origin !== origin) {
    throw new Error("WebAuthn client data mismatch");
  }
  return data;
}

async function parseAuthenticatorData(
  value: string,
  expectedRpId: string,
  requireUserVerification: boolean,
): Promise<{ bytes: Uint8Array; signCount: number; userVerified: boolean }> {
  const bytes = decodeBase64Url(value);
  if (bytes.length < 37) throw new Error("Malformed WebAuthn authenticator data");
  const expectedRpIdHash = await digest(new TextEncoder().encode(expectedRpId));
  if (!equalBytes(bytes.slice(0, 32), expectedRpIdHash)) throw new Error("WebAuthn RP ID mismatch");
  const flags = bytes[32]!;
  const userPresent = (flags & 0x01) !== 0;
  const userVerified = (flags & 0x04) !== 0;
  if (!userPresent || (requireUserVerification && !userVerified)) {
    throw new Error("WebAuthn user verification failed");
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return { bytes, signCount: view.getUint32(33), userVerified };
}

export async function validateWebAuthnRegistration(
  input: WebAuthnRegistrationInput,
): Promise<{ signCount: number; userVerified: boolean }> {
  parseClientData(
    input.clientDataJson,
    "webauthn.create",
    input.expectedChallenge,
    input.expectedOrigin,
  );
  const authenticator = await parseAuthenticatorData(
    input.authenticatorData,
    input.expectedRpId,
    input.requireUserVerification ?? true,
  );
  if ((decodeBase64Url(input.authenticatorData)[32]! & 0x40) === 0) {
    throw new Error("WebAuthn attested credential data missing");
  }
  return { signCount: authenticator.signCount, userVerified: authenticator.userVerified };
}

export async function verifyWebAuthnAssertion(
  input: WebAuthnAssertionInput,
): Promise<WebAuthnAssertionResult> {
  parseClientData(
    input.clientDataJson,
    "webauthn.get",
    input.expectedChallenge,
    input.expectedOrigin,
  );
  const authenticator = await parseAuthenticatorData(
    input.authenticatorData,
    input.expectedRpId,
    input.requireUserVerification ?? true,
  );
  const clientDataHash = await digest(decodeBase64Url(input.clientDataJson));
  const signedData = new Uint8Array(authenticator.bytes.length + clientDataHash.length);
  signedData.set(authenticator.bytes);
  signedData.set(clientDataHash, authenticator.bytes.length);
  const publicKey = await crypto.subtle.importKey(
    "spki",
    decodeBase64Url(input.publicKeySpki).slice().buffer as ArrayBuffer,
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["verify"],
  );
  const valid = await crypto.subtle.verify(
    { name: "ECDSA", hash: "SHA-256" },
    publicKey,
    decodeBase64Url(input.signature).slice().buffer as ArrayBuffer,
    signedData.slice().buffer as ArrayBuffer,
  );
  if (!valid) throw new Error("Invalid WebAuthn assertion signature");
  return { signCount: authenticator.signCount, userVerified: authenticator.userVerified };
}

export { encodeBase64Url };

