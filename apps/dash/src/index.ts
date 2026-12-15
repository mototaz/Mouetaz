/// <reference types="@cloudflare/workers-types" />

import { authorizeDashboardRequest } from "./auth.js";
import { applySecurityHeaders, createSecurityNonce } from "./security.js";

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { "cache-control": "no-store" } });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const nonce = createSecurityNonce();
    const authorization = await authorizeDashboardRequest(request, env);
    if (!authorization.authorized)
      return applySecurityHeaders(
        json({ error: authorization.reason }, authorization.status),
        nonce,
      );

    const url = new URL(request.url);
    if (url.pathname === "/api/health" && request.method === "GET") {
      return applySecurityHeaders(json({ status: "ok", app: "dash" }), nonce);
    }
    return applySecurityHeaders(json({ error: "Not found" }, 404), nonce);
  },
} satisfies ExportedHandler<Env>;

