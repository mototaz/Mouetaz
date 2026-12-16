import { checkRateLimit, type RateLimitDatabase } from "./rate-limits.js";
import { isCsrfSafeRequest } from "./security.js";

export interface OwnerMutationProtectionEnv {
  DASH_ORIGIN?: string;
  RATE_LIMIT_SECRET?: string;
  CORE_DB?: RateLimitDatabase;
}

export async function protectOwnerMutation(
  request: Request,
  env: OwnerMutationProtectionEnv,
  now = Date.now(),
): Promise<Response | null> {
  if (!env.DASH_ORIGIN || !isCsrfSafeRequest(request, env.DASH_ORIGIN)) {
    return Response.json({ error: "Invalid request origin" }, { status: 403 });
  }
  if (!env.CORE_DB || !env.RATE_LIMIT_SECRET) {
    return Response.json({ error: "Request protection is not configured" }, { status: 503 });
  }
  const subject = request.headers.get("CF-Connecting-IP") ?? "unknown";
  const decision = await checkRateLimit(
    env.CORE_DB,
    subject,
    env.RATE_LIMIT_SECRET,
    now,
    60_000,
    30,
  );
  if (!decision.allowed) {
    return new Response(JSON.stringify({ error: "Too many requests" }), {
      status: 429,
      headers: {
        "content-type": "application/json",
        "cache-control": "no-store",
        "retry-after": String(Math.ceil((decision.resetAt - now) / 1000)),
      },
    });
  }
  return null;
}

