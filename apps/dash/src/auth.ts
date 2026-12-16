import {
  createAccessJwtVerifier,
  type AccessClaims,
} from "../../../packages/crypto/src/access-jwt.js";

export interface DashAuthEnv {
  ACCESS_JWKS_URL?: string;
  ACCESS_ISSUER?: string;
  ACCESS_AUDIENCE?: string;
  OWNER_EMAIL?: string;
  SERVICE_TOKEN_CLIENT_IDS?: string;
  LOCAL_TEST_AUTH?: string;
  LOCAL_TEST_JWK?: string;
  LOCAL_TEST_ISSUER?: string;
  LOCAL_TEST_AUDIENCE?: string;
  WEBAUTHN_RP_ID?: string;
}

export type AuthResult =
  | { authorized: true; kind: "owner" | "service"; claims: AccessClaims }
  | { authorized: false; status: 401 | 503; reason: string };

const verifierCache = new Map<string, ReturnType<typeof createAccessJwtVerifier>>();
const SERVICE_ROUTE_ALLOWLIST = new Map([
  ["GET /api/health", "health"],
  ["POST /api/ops/backup-runs", "backup"],
  ["POST /api/ops/restore-drills", "restore"],
]);

function serviceClientIds(value: string | undefined): Set<string> {
  return new Set(
    (value ?? "")
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean),
  );
}

export function serviceTokenMayCall(
  method: string,
  pathname: string,
  clientName: string,
  clientIds: Set<string>,
): boolean {
  return (
    SERVICE_ROUTE_ALLOWLIST.has(`${method.toUpperCase()} ${pathname}`) && clientIds.has(clientName)
  );
}

export async function authorizeDashboardRequest(
  request: Request,
  env: DashAuthEnv,
): Promise<AuthResult> {
  const { ACCESS_JWKS_URL, ACCESS_ISSUER, ACCESS_AUDIENCE, OWNER_EMAIL } = env;
  if (!OWNER_EMAIL) {
    return { authorized: false, status: 503, reason: "Dashboard authentication is not configured" };
  }

  const token = request.headers.get("Cf-Access-Jwt-Assertion");
  if (!token) return { authorized: false, status: 401, reason: "Access token required" };

  const requestHost = new URL(request.url).hostname;
  const localTestMode =
    env.LOCAL_TEST_AUTH === "true" &&
    (requestHost === "localhost" || requestHost === "127.0.0.1" || requestHost === "[::1]");
  const issuer = localTestMode ? env.LOCAL_TEST_ISSUER : ACCESS_ISSUER;
  const audience = localTestMode ? env.LOCAL_TEST_AUDIENCE : ACCESS_AUDIENCE;
  const jwksUrl = localTestMode ? "https://local.invalid/jwks" : ACCESS_JWKS_URL;
  if (!issuer || !audience || !jwksUrl) {
    return { authorized: false, status: 503, reason: "Dashboard authentication is not configured" };
  }

  const verifierKey = `${jwksUrl}\n${issuer}\n${audience}`;
  let verify = verifierCache.get(verifierKey);
  if (!verify) {
    let fetcher: typeof fetch | undefined;
    if (localTestMode) {
      try {
        const parsed = JSON.parse(env.LOCAL_TEST_JWK ?? "null") as { keys?: unknown };
        if (!parsed || !Array.isArray(parsed.keys)) throw new Error("invalid local key set");
        fetcher = async () => Response.json(parsed);
      } catch {
        return {
          authorized: false,
          status: 503,
          reason: "Local test authentication is not configured",
        };
      }
    }
    verify = createAccessJwtVerifier({
      issuer,
      audience,
      jwksUrl,
      ...(fetcher ? { fetcher } : {}),
    });
    verifierCache.set(verifierKey, verify);
  }

  let claims: AccessClaims;
  try {
    claims = await verify(token);
  } catch {
    return { authorized: false, status: 401, reason: "Invalid Access token" };
  }

  if (typeof claims.common_name === "string") {
    const allowed = serviceTokenMayCall(
      request.method,
      new URL(request.url).pathname,
      claims.common_name,
      serviceClientIds(env.SERVICE_TOKEN_CLIENT_IDS),
    );
    return allowed
      ? { authorized: true, kind: "service", claims }
      : {
          authorized: false,
          status: 401,
          reason: "Service token is not authorized for this route",
        };
  }

  if (
    typeof claims.email !== "string" ||
    claims.email.toLowerCase() !== OWNER_EMAIL.toLowerCase()
  ) {
    return { authorized: false, status: 401, reason: "Owner identity required" };
  }
  return { authorized: true, kind: "owner", claims };
}

