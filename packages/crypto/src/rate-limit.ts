export async function hashRateLimitSubject(
  subject: string,
  secret: string,
  rotationWindow: string,
): Promise<string> {
  if (secret.length < 32) throw new Error("Rate-limit secret must be at least 32 characters");
  if (!subject || !rotationWindow)
    throw new Error("Rate-limit subject and rotation window are required");
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = new Uint8Array(
    await crypto.subtle.sign(
      "HMAC",
      key,
      new TextEncoder().encode(`${rotationWindow}\0${subject}`),
    ),
  );
  let binary = "";
  for (const byte of signature) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/u, "");
}
