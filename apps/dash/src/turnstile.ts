const SITEVERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const MAX_TOKEN_LENGTH = 2048;

interface SiteverifyResponse {
  success?: boolean;
  hostname?: string;
  action?: string;
}

export interface TurnstileOptions {
  secret: string;
  expectedHostname?: string;
  expectedAction?: string;
  fetcher?: typeof fetch;
}

export async function verifyTurnstileToken(
  token: string,
  options: TurnstileOptions,
): Promise<boolean> {
  if (!token || token.length > MAX_TOKEN_LENGTH || !options.secret) return false;
  const form = new URLSearchParams({ secret: options.secret, response: token });
  const fetcher = options.fetcher ?? fetch;
  try {
    const response = await fetcher(SITEVERIFY_URL, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: form,
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return false;
    const result = (await response.json()) as SiteverifyResponse;
    return (
      result.success === true &&
      (options.expectedHostname === undefined || result.hostname === options.expectedHostname) &&
      (options.expectedAction === undefined || result.action === options.expectedAction)
    );
  } catch {
    return false;
  }
}
