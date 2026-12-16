import { authorizeDashboardRequest, type DashAuthEnv } from "./auth.js";
import { protectOwnerMutation, type OwnerMutationProtectionEnv } from "./request-protection.js";
import { applySecurityHeaders, createSecurityNonce } from "./security.js";
import { authenticateOwnerSession } from "./session-auth.js";
import {
  createAuthChallenge,
  createOwnerSession,
  revokeOwnerSession,
  type OwnerAuthDatabase,
} from "../../../packages/db/src/owner-auth.js";
import { sessionCookie } from "../../../packages/crypto/src/sessions.js";
import { isCeremonyPurpose } from "./webauthn-auth.js";

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { "cache-control": "no-store" } });
}

async function readJson(request: Request): Promise<Record<string, unknown> | null> {
  if (request.headers.get("content-type")?.split(";", 1)[0]?.trim() !== "application/json")
    return null;
  try {
    const body = (await request.json()) as unknown;
    return body && typeof body === "object" && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

export default {
  async fetch(
    request: Request,
    env: DashAuthEnv & OwnerMutationProtectionEnv & { CORE_DB?: OwnerAuthDatabase },
  ): Promise<Response> {
    const nonce = createSecurityNonce();
    const authorization = await authorizeDashboardRequest(request, env);
    if (!authorization.authorized)
      return applySecurityHeaders(
        json({ error: authorization.reason }, authorization.status),
        nonce,
      );

    if (authorization.kind === "owner" && !["GET", "HEAD", "OPTIONS"].includes(request.method)) {
      const protection = await protectOwnerMutation(request, env);
      if (protection) return applySecurityHeaders(protection, nonce);
    }

    const url = new URL(request.url);

    if (authorization.kind === "owner" && url.pathname === "/api/auth/session") {
      if (request.method !== "POST" || !env.CORE_DB) {
        return applySecurityHeaders(json({ error: "Session creation is unavailable" }, 503), nonce);
      }
      const existing = await authenticateOwnerSession(request, env.CORE_DB);
      if (existing) return applySecurityHeaders(json({ status: "ok" }), nonce);
      const session = await createOwnerSession(env.CORE_DB, Date.now(), {
        country: request.headers.get("cf-ipcountry"),
        userAgentSummary: request.headers.get("user-agent"),
      });
      const response = json({ status: "ok", expiresAt: session.expiresAt });
      response.headers.set("set-cookie", sessionCookie(session.token, 15 * 60));
      return applySecurityHeaders(response, nonce);
    }

    if (authorization.kind === "owner" && url.pathname !== "/api/auth/challenge") {
      if (!env.CORE_DB)
        return applySecurityHeaders(json({ error: "Session store unavailable" }, 503), nonce);
      const session = await authenticateOwnerSession(request, env.CORE_DB);
      if (!session)
        return applySecurityHeaders(json({ error: "Owner session required" }, 401), nonce);
    }

    if (authorization.kind === "owner" && url.pathname === "/api/auth/challenge") {
      if (request.method !== "POST" || !env.CORE_DB)
        return applySecurityHeaders(
          json({ error: "Challenge issuance is unavailable" }, 503),
          nonce,
        );
      const body = await readJson(request);
      const purpose = typeof body?.purpose === "string" ? body.purpose : "";
      if (!isCeremonyPurpose(purpose))
        return applySecurityHeaders(json({ error: "Invalid ceremony purpose" }, 400), nonce);
      if (purpose === "step_up" && !(await authenticateOwnerSession(request, env.CORE_DB)))
        return applySecurityHeaders(json({ error: "Owner session required" }, 401), nonce);
      const challenge = await createAuthChallenge(env.CORE_DB, purpose);
      return applySecurityHeaders(json({ challenge, purpose }), nonce);
    }

    if (authorization.kind === "owner" && url.pathname === "/api/auth/logout") {
      if (request.method !== "POST" || !env.CORE_DB)
        return applySecurityHeaders(json({ error: "Logout is unavailable" }, 503), nonce);
      const token = request.headers.get("cookie")?.match(/(?:^|;\s*)__Host-mz_s=([^;]+)/u)?.[1];
      if (token) await revokeOwnerSession(env.CORE_DB, token);
      const response = json({ status: "ok" });
      response.headers.set(
        "set-cookie",
        "__Host-mz_s=; Max-Age=0; Path=/; Secure; HttpOnly; SameSite=Strict",
      );
      return applySecurityHeaders(response, nonce);
    }
    if (url.pathname === "/api/health" && request.method === "GET") {
      return applySecurityHeaders(json({ status: "ok", app: "dash" }), nonce);
    }
    return applySecurityHeaders(json({ error: "Not found" }, 404), nonce);
  },
};

