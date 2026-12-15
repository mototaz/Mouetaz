import { afterEach, describe, expect, it, vi } from "vitest";
import { createAccessJwtVerifier, type AccessClaims } from "../packages/crypto/src/access-jwt.js";

const issuer = "https://example.cloudflareaccess.com";
const audience = "staging-app-audience";
const ownerEmail = "owner@example.test";
const now = 1_800_000_000;

function base64Url(value: Uint8Array | string): string {
  const bytes = typeof value === "string" ? new TextEncoder().encode(value) : value;
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/u, "");
}

async function makeToken(overrides: Partial<AccessClaims> = {}) {
  const pair = await crypto.subtle.generateKey(
    {
      name: "RSASSA-PKCS1-v1_5",
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: "SHA-256",
    },
    true,
    ["sign", "verify"],
  );
  const publicJwk = await crypto.subtle.exportKey("jwk", pair.publicKey);
  const jwk = { ...publicJwk, kid: "test-key", use: "sig" };
  const header = base64Url(JSON.stringify({ alg: "RS256", kid: "test-key", typ: "JWT" }));
  const claims: AccessClaims = {
    iss: issuer,
    aud: audience,
    sub: "owner-subject",
    email: ownerEmail,
    iat: now - 10,
    nbf: now - 10,
    exp: now + 60,
    ...overrides,
  };
  const payload = base64Url(JSON.stringify(claims));
  const signingInput = `${header}.${payload}`;
  const signature = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    pair.privateKey,
    new TextEncoder().encode(signingInput),
  );
  const token = `${signingInput}.${base64Url(new Uint8Array(signature))}`;
  const fetcher = vi.fn(async () => new Response(JSON.stringify({ keys: [jwk] }), { status: 200 }));
  return { token, fetcher };
}

describe("Cloudflare Access JWT verification", () => {
  afterEach(() => vi.restoreAllMocks());

  it("verifies a signed owner token and accepts an audience array", async () => {
    const { token, fetcher } = await makeToken({ aud: ["other-audience", audience] });
    const verify = createAccessJwtVerifier({
      issuer,
      audience,
      ownerEmail,
      jwksUrl: `${issuer}/cdn-cgi/access/certs`,
      fetcher,
    });
    const claims = await verify(token, now);

    expect(claims.sub).toBe("owner-subject");
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["issuer", { iss: "https://attacker.example" }],
    ["audience", { aud: "another-app" }],
    ["owner identity", { email: "other@example.test" }],
    ["expiration", { exp: now }],
    ["not-before", { nbf: now + 1 }],
  ])("rejects an invalid %s", async (_label, overrides) => {
    const { token, fetcher } = await makeToken(overrides);
    const verify = createAccessJwtVerifier({
      issuer,
      audience,
      ownerEmail,
      jwksUrl: `${issuer}/cdn-cgi/access/certs`,
      fetcher,
    });
    await expect(verify(token, now)).rejects.toThrow();
  });

  it("rejects a changed payload even when its claims look valid", async () => {
    const { token, fetcher } = await makeToken();
    const [header, , signature] = token.split(".");
    const changedPayload = base64Url(
      JSON.stringify({
        iss: issuer,
        aud: audience,
        sub: "attacker",
        email: ownerEmail,
        exp: now + 60,
      }),
    );
    const verify = createAccessJwtVerifier({
      issuer,
      audience,
      ownerEmail,
      jwksUrl: `${issuer}/cdn-cgi/access/certs`,
      fetcher,
    });
    await expect(verify(`${header}.${changedPayload}.${signature}`, now)).rejects.toThrow(
      "Invalid access token signature",
    );
  });
});

