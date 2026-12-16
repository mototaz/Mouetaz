import {
  touchOwnerSession,
  type OwnerAuthDatabase,
  type OwnerSession,
} from "../../../packages/db/src/owner-auth.js";

const SESSION_COOKIE = "__Host-mz_s";

function readCookie(header: string | null, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(";")) {
    const separator = part.indexOf("=");
    if (separator < 0) continue;
    const key = part.slice(0, separator).trim();
    if (key === name) return part.slice(separator + 1).trim();
  }
  return null;
}

export async function authenticateOwnerSession(
  request: Request,
  db: OwnerAuthDatabase,
  now = Date.now(),
): Promise<OwnerSession | null> {
  const token = readCookie(request.headers.get("cookie"), SESSION_COOKIE);
  if (!token || !/^[A-Za-z0-9_-]{43}$/u.test(token)) return null;
  return touchOwnerSession(db, token, now);
}

