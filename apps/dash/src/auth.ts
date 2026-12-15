import {
  createAccessJwtVerifier,
  type AccessClaims,
} from "../../../packages/crypto/src/access-jwt.js";

export type DashAuthEnv = Partial<
  Pick<
    Env,
    | "ACCESS_JWKS_URL"
    | "ACCESS_ISSUER"
    | "ACCESS_AUDIENCE"
    | "OWNER_EMAIL"
    | "SERVICE_TOKEN_CLIENT_IDS"
  >
>;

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
  if (!ACCESS_JWKS_URL || !ACCESS_ISSUER || !ACCESS_AUDIENCE || !OWNER_EMAIL) {
    return { authorized: false, status: 503, reason: "Dashboard authentication is not configured" };
  }

  const token = request.headers.get("Cf-Access-Jwt-Assertion");
  if (!token) return { authorized: false, status: 401, reason: "Access token required" };

  const verifierKey = `${ACCESS_JWKS_URL}\n${ACCESS_ISSUER}\n${ACCESS_AUDIENCE}`;
  let verify = verifierCache.get(verifierKey);
  if (!verify) {
    verify = createAccessJwtVerifier({
      issuer: ACCESS_ISSUER,
      audience: ACCESS_AUDIENCE,
      jwksUrl: ACCESS_JWKS_URL,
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

