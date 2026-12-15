export interface AccessClaims {
  iss: string;
  aud: string | string[];
  sub: string;
  exp: number;
  nbf?: number;
  email?: string;
  common_name?: string;
  [claim: string]: unknown;
}

interface AccessHeader {
  alg: string;
  kid: string;
  typ?: string;
}

interface JsonWebKeySet {
  keys: AccessJsonWebKey[];
}

type AccessJsonWebKey = JsonWebKey & { kid?: string };

export interface AccessJwtVerifierOptions {
  issuer: string;
  audience: string;
  jwksUrl: string;
  ownerEmail?: string;
  fetcher?: typeof fetch;
  cacheTtlMs?: number;
}

export class AccessTokenError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AccessTokenError";
  }
}

function decodeBase64Url(value: string): Uint8Array {
  const normalized = value.replaceAll("-", "+").replaceAll("_", "/");
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=");
  let binary: string;
  try {
    binary = atob(padded);
  } catch {
    throw new AccessTokenError("Malformed access token encoding");
  }
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

function decodeJsonPart<T>(part: string): T {
  try {
    return JSON.parse(new TextDecoder().decode(decodeBase64Url(part))) as T;
  } catch (error) {
    if (error instanceof AccessTokenError) throw error;
    throw new AccessTokenError("Malformed access token JSON");
  }
}

function encodeTokenPart(value: string): Uint8Array {
  return new TextEncoder().encode(value);
}

function asArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.slice().buffer as ArrayBuffer;
}

function hasAudience(claim: string | string[], expected: string): boolean {
  return typeof claim === "string" ? claim === expected : claim.includes(expected);
}

export function createAccessJwtVerifier(options: AccessJwtVerifierOptions) {
  const fetcher = options.fetcher ?? fetch;
  const cacheTtlMs = options.cacheTtlMs ?? 300_000;
  let cachedKeys: JsonWebKeySet | undefined;
  let expiresAt = 0;
  let pendingFetch: Promise<JsonWebKeySet> | undefined;

  async function loadKeys(forceRefresh = false): Promise<JsonWebKeySet> {
    if (!forceRefresh && cachedKeys && Date.now() < expiresAt) return cachedKeys;
    if (pendingFetch) {
      const inFlightKeys = await pendingFetch;
      if (!forceRefresh) return inFlightKeys;
    }

    pendingFetch = (async () => {
      const response = await fetcher(options.jwksUrl, {
        headers: { accept: "application/json" },
      });
      if (!response.ok) throw new AccessTokenError("Unable to load access signing keys");
      const data = (await response.json()) as JsonWebKeySet;
      if (!Array.isArray(data.keys)) throw new AccessTokenError("Invalid access signing keys");
      cachedKeys = data;
      expiresAt = Date.now() + cacheTtlMs;
      return data;
    })();

    try {
      return await pendingFetch;
    } finally {
      pendingFetch = undefined;
    }
  }

  return async function verifyAccessJwt(
    token: string,
    nowSeconds = Date.now() / 1000,
  ): Promise<AccessClaims> {
    if (token.length > 16_384) throw new AccessTokenError("Access token is too large");
    const parts = token.split(".");
    if (parts.length !== 3) throw new AccessTokenError("Malformed access token");

    const [encodedHeader, encodedClaims, encodedSignature] = parts;
    if (!encodedHeader || !encodedClaims || !encodedSignature) {
      throw new AccessTokenError("Malformed access token");
    }

    const header = decodeJsonPart<AccessHeader>(encodedHeader);
    const claims = decodeJsonPart<AccessClaims>(encodedClaims);
    if (!header || typeof header !== "object" || Array.isArray(header)) {
      throw new AccessTokenError("Malformed access token header");
    }
    if (!claims || typeof claims !== "object" || Array.isArray(claims)) {
      throw new AccessTokenError("Malformed access token claims");
    }
    if (header.alg !== "RS256" || typeof header.kid !== "string" || header.kid.length === 0) {
      throw new AccessTokenError("Unsupported access token signature");
    }
    if (typeof claims.iss !== "string" || typeof claims.sub !== "string") {
      throw new AccessTokenError("Malformed access token identity claims");
    }
    if (typeof claims.aud !== "string" && !Array.isArray(claims.aud)) {
      throw new AccessTokenError("Malformed access token audience");
    }
    if (claims.iss !== options.issuer) throw new AccessTokenError("Invalid access token issuer");
    if (!hasAudience(claims.aud, options.audience))
      throw new AccessTokenError("Invalid access token audience");
    if (typeof claims.sub !== "string" || claims.sub.length === 0) {
      throw new AccessTokenError("Invalid access token subject");
    }
    if (!Number.isFinite(claims.exp) || claims.exp <= nowSeconds) {
      throw new AccessTokenError("Expired access token");
    }
    if (claims.nbf !== undefined && (!Number.isFinite(claims.nbf) || claims.nbf > nowSeconds)) {
      throw new AccessTokenError("Access token is not active yet");
    }
    if (
      options.ownerEmail !== undefined &&
      (typeof claims.email !== "string" ||
        claims.email.toLowerCase() !== options.ownerEmail.toLowerCase())
    ) {
      throw new AccessTokenError("Invalid access token identity");
    }

    let key = (await loadKeys()).keys.find((candidate) => candidate.kid === header.kid);
    if (!key) key = (await loadKeys(true)).keys.find((candidate) => candidate.kid === header.kid);
    if (
      !key ||
      key.kty !== "RSA" ||
      (key.use && key.use !== "sig") ||
      (key.alg && key.alg !== "RS256") ||
      (key.key_ops && !key.key_ops.includes("verify"))
    ) {
      throw new AccessTokenError("Unknown access signing key");
    }

    let cryptoKey: CryptoKey;
    try {
      cryptoKey = await crypto.subtle.importKey(
        "jwk",
        key,
        { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
        false,
        ["verify"],
      );
    } catch {
      throw new AccessTokenError("Invalid access signing key");
    }

    const signedData = asArrayBuffer(encodeTokenPart(`${encodedHeader}.${encodedClaims}`));
    const signature = decodeBase64Url(encodedSignature);
    const valid = await crypto.subtle.verify(
      "RSASSA-PKCS1-v1_5",
      cryptoKey,
      asArrayBuffer(signature),
      signedData,
    );
    if (!valid) throw new AccessTokenError("Invalid access token signature");
    return claims;
  };
}

