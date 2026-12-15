const SESSION_IDLE_MS = 15 * 60 * 1000;
const SESSION_ABSOLUTE_MS = 8 * 60 * 60 * 1000;

export interface SessionLifetime {
  createdAt: number;
  lastActivityAt: number;
}

export function createOpaqueSessionToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return toBase64Url(bytes);
}

export async function hashSessionToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return toBase64Url(new Uint8Array(digest));
}

export async function hashRecoveryCode(code: string, pepper: string): Promise<string> {
  if (pepper.length < 32) throw new Error("Recovery-code pepper must be at least 32 characters");
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(pepper),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const digest = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(code.trim().toUpperCase()),
  );
  return toBase64Url(new Uint8Array(digest));
}

export function sessionExpiry(lifetime: SessionLifetime): number {
  return Math.min(
    lifetime.lastActivityAt + SESSION_IDLE_MS,
    lifetime.createdAt + SESSION_ABSOLUTE_MS,
  );
}

export function isSessionActive(lifetime: SessionLifetime, now = Date.now()): boolean {
  return Number.isFinite(sessionExpiry(lifetime)) && sessionExpiry(lifetime) > now;
}

export function sessionCookie(token: string, maxAgeSeconds: number): string {
  if (!/^[A-Za-z0-9_-]{40,}$/.test(token)) throw new Error("Invalid session token");
  if (!Number.isInteger(maxAgeSeconds) || maxAgeSeconds < 1)
    throw new Error("Invalid session lifetime");
  return `__Host-mz_s=${token}; Max-Age=${maxAgeSeconds}; Path=/; Secure; HttpOnly; SameSite=Strict`;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/u, "");
}

