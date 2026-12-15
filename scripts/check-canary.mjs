import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";

const canaryPath = "tests/fixtures/planted-secret.canary";
const canary = readFileSync(canaryPath, "utf8").trim();
const result = spawnSync("gitleaks", ["stdin", "--no-banner", "--redact"], {
  input: `sample credential ${canary}`,
  encoding: "utf8",
});

if (result.error) {
  process.stderr.write("gitleaks is required to verify the synthetic canary.\n");
  process.exit(2);
}
if (result.status === 0) {
  process.stderr.write("The secret scanner did not detect the synthetic canary.\n");
  process.exit(1);
}
if (result.status !== 1) {
  process.stderr.write("The secret scanner failed while checking the synthetic canary.\n");
  process.exit(result.status ?? 2);
}
process.stdout.write("Synthetic secret canary was detected and redacted.\n");
