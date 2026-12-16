import { describe, expect, it } from "vitest";
import {
  encodeBase64Url,
  verifyWebAuthnAssertion,
  validateWebAuthnRegistration,
} from "../packages/crypto/src/webauthn.js";

const origin = "http://localhost:5173";
const rpId = "localhost";
const challenge = "local-challenge";

function clientData(type: string): string {
  return encodeBase64Url(new TextEncoder().encode(JSON.stringify({ type, challenge, origin })));
}

async function authenticatorData(flags = 0x05, count = 1): Promise<string> {
  const rpHash = new Uint8Array(
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode(rpId)),
  );
  const bytes = new Uint8Array(37);
  bytes.set(rpHash);
  bytes[32] = flags;
  new DataView(bytes.buffer).setUint32(33, count);
  return encodeBase64Url(bytes);
}

describe("WebAuthn verification", () => {
  it("validates registration client data, RP ID and user verification", async () => {
    await expect(
      validateWebAuthnRegistration({
        clientDataJson: clientData("webauthn.create"),
        authenticatorData: encodeBase64Url(
          new Uint8Array([
            ...(await (async () => {
              const data = new Uint8Array(37);
              data.set(
                new Uint8Array(
                  await crypto.subtle.digest("SHA-256", new TextEncoder().encode(rpId)),
                ),
              );
              data[32] = 0x45;
              new DataView(data.buffer).setUint32(33, 1);
              return data;
            })()),
            ...new Uint8Array(16),
          ]),
        ),
        expectedChallenge: challenge,
        expectedOrigin: origin,
        expectedRpId: rpId,
      }),
    ).resolves.toMatchObject({ signCount: 1, userVerified: true });
  });

  it("verifies a P-256 assertion signature and rejects tampering", async () => {
    const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, [
      "sign",
      "verify",
    ]);
    const authData = await authenticatorData();
    const clientHash = new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(clientData("webauthn.get"))),
    );
    const signed = new Uint8Array([...decode(authData), ...clientHash]);
    const signature = new Uint8Array(
      await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, pair.privateKey, signed),
    );
    const spki = new Uint8Array(await crypto.subtle.exportKey("spki", pair.publicKey));
    await expect(
      verifyWebAuthnAssertion({
        clientDataJson: clientData("webauthn.get"),
        authenticatorData: authData,
        signature: encodeBase64Url(signature),
        publicKeySpki: encodeBase64Url(spki),
        expectedChallenge: challenge,
        expectedOrigin: origin,
        expectedRpId: rpId,
      }),
    ).resolves.toMatchObject({ signCount: 1, userVerified: true });
    signature[0]! ^= 1;
    await expect(
      verifyWebAuthnAssertion({
        clientDataJson: clientData("webauthn.get"),
        authenticatorData: authData,
        signature: encodeBase64Url(signature),
        publicKeySpki: encodeBase64Url(spki),
        expectedChallenge: challenge,
        expectedOrigin: origin,
        expectedRpId: rpId,
      }),
    ).rejects.toThrow();
  });
});

function decode(value: string): Uint8Array {
  const normalized = value
    .replaceAll("-", "+")
    .replaceAll("_", "/")
    .padEnd(Math.ceil(value.length / 4) * 4, "=");
  const binary = atob(normalized);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

