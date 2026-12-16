import { authorizeDashboardRequest, type DashAuthEnv } from "./auth.js";
import { protectOwnerMutation, type OwnerMutationProtectionEnv } from "./request-protection.js";
import { applySecurityHeaders, createSecurityNonce } from "./security.js";

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { "cache-control": "no-store" } });
}

export default {
  async fetch(request: Request, env: DashAuthEnv & OwnerMutationProtectionEnv): Promise<Response> {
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
    if (url.pathname === "/api/health" && request.method === "GET") {
      return applySecurityHeaders(json({ status: "ok", app: "dash" }), nonce);
    }
    return applySecurityHeaders(json({ error: "Not found" }, 404), nonce);
  },
};

