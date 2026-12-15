import { authorizeDashboardRequest, type DashAuthEnv } from "./auth.js";

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { "cache-control": "no-store" } });
}

export default {
  async fetch(request: Request, env: DashAuthEnv): Promise<Response> {
    const authorization = await authorizeDashboardRequest(request, env);
    if (!authorization.authorized)
      return json({ error: authorization.reason }, authorization.status);

    const url = new URL(request.url);
    if (url.pathname === "/api/health" && request.method === "GET") {
      return json({ status: "ok", app: "dash" });
    }
    return json({ error: "Not found" }, 404);
  },
};

