import { readFile } from "node:fs/promises";

const config = await readFile(new URL("../apps/dash/wrangler.jsonc", import.meta.url), "utf8");
const failures = [];
if (process.env.DEPLOY_APPROVED !== "true")
  failures.push("Set DEPLOY_APPROVED=true only after reviewing the staging plan.");
if (process.env.PAID_ACTIONS_APPROVED === "true")
  failures.push("PAID_ACTIONS_APPROVED must not be enabled.");
if (/r2_buckets\s*:/u.test(config))
  failures.push("Live R2 bindings are forbidden by the M1 cost boundary.");
for (const name of ["ACCESS_JWKS_URL", "ACCESS_ISSUER", "ACCESS_AUDIENCE", "OWNER_EMAIL"]) {
  if (!process.env[name]) failures.push(`Missing staging configuration: ${name}`);
}
if (failures.length) {
  console.error("Staging preflight failed (no deployment attempted):");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exitCode = 1;
} else console.log("Staging preflight passed. Review and run deployment manually.");

