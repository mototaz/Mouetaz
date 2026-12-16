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
import {
  completePasskeyAssertion,
  completePasskeyRegistration,
  isCeremonyPurpose,
} from "./webauthn-auth.js";
import { sendOwnerAlert, type OwnerAlertEnv } from "./alerts.js";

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

function requiredString(body: Record<string, unknown> | null, key: string): string | null {
  const value = body?.[key];
  return typeof value === "string" && value.length > 0 && value.length <= 16_384 ? value : null;
}

export default {
  async fetch(
    request: Request,
    env: DashAuthEnv & OwnerMutationProtectionEnv & OwnerAlertEnv & { CORE_DB?: OwnerAuthDatabase },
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

    const ceremonyRoute =
      url.pathname === "/api/auth/challenge" ||
      url.pathname === "/api/auth/passkey/registration" ||
      url.pathname === "/api/auth/passkey/authentication";
    if (authorization.kind === "owner" && !ceremonyRoute) {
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

    if (
      authorization.kind === "owner" &&
      (url.pathname === "/api/auth/passkey/registration" ||
        url.pathname === "/api/auth/passkey/authentication")
    ) {
      if (request.method !== "POST" || !env.CORE_DB || !env.DASH_ORIGIN) {
        return applySecurityHeaders(
          json({ error: "Passkey authentication is unavailable" }, 503),
          nonce,
        );
      }
      const body = await readJson(request);
      const challenge = requiredString(body, "challenge");
      const credentialId = requiredString(body, "credentialId");
      const clientDataJson = requiredString(body, "clientDataJson");
      const authenticatorData = requiredString(body, "authenticatorData");
      if (!challenge || !credentialId || !clientDataJson || !authenticatorData) {
        return applySecurityHeaders(json({ error: "Invalid passkey response" }, 400), nonce);
      }
      const config = { origin: env.DASH_ORIGIN, rpId: env.WEBAUTHN_RP_ID ?? "localhost" };
      try {
        if (url.pathname.endsWith("registration")) {
          const publicKeySpki = requiredString(body, "publicKeySpki");
          if (!publicKeySpki)
            return applySecurityHeaders(json({ error: "Invalid passkey response" }, 400), nonce);
          await completePasskeyRegistration(
            env.CORE_DB,
            {
              challenge,
              credentialId,
              publicKeySpki,
              clientDataJson,
              authenticatorData,
              nickname: typeof body?.nickname === "string" ? body.nickname : null,
            },
            config,
          );
        } else {
          const signature = requiredString(body, "signature");
          if (!signature)
            return applySecurityHeaders(json({ error: "Invalid passkey response" }, 400), nonce);
          await completePasskeyAssertion(
            env.CORE_DB,
            {
              challenge,
              credentialId,
              clientDataJson,
              authenticatorData,
              signature,
            },
            config,
          );
        }
        const session = await createOwnerSession(env.CORE_DB, Date.now(), {
          country: request.headers.get("cf-ipcountry"),
          userAgentSummary: request.headers.get("user-agent"),
        });
        const response = json({ status: "ok", expiresAt: session.expiresAt });
        response.headers.set("set-cookie", sessionCookie(session.token, 15 * 60));
        try {
          await sendOwnerAlert(env, {
            subject: "Dashboard passkey sign-in",
            text: "A dashboard passkey ceremony completed successfully.",
          });
        } catch {
          // Alert delivery must not turn a valid authentication into a failure.
        }
        return applySecurityHeaders(response, nonce);
      } catch {
        return applySecurityHeaders(json({ error: "Passkey authentication failed" }, 401), nonce);
      }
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

