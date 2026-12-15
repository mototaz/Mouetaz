import { execFileSync, spawn } from "node:child_process";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const apps = [
  ["portfolio", "4321", "9229"],
  ["dash", "5173", "9230"],
  ["scheduler", "8788", "9231"],
];
const root = fileURLToPath(new URL("../", import.meta.url));
const wrangler = resolve(root, "node_modules/wrangler/bin/wrangler.js");
execFileSync(
  process.execPath,
  [
    wrangler,
    "d1",
    "migrations",
    "apply",
    "local-core",
    "--local",
    "--force",
    "--config",
    "apps/dash/wrangler.jsonc",
  ],
  { cwd: root, stdio: "inherit" },
);
let stopping = false;
const children = apps.map(([name, port, inspectorPort]) =>
  spawn(
    process.execPath,
    [
      wrangler,
      "dev",
      "--config",
      `apps/${name}/wrangler.jsonc`,
      "--port",
      port,
      "--inspector-port",
      inspectorPort,
      "--show-interactive-dev-session=false",
    ],
    {
      cwd: root,
      stdio: "inherit",
    },
  ),
);

const stop = () => {
  stopping = true;
  children.forEach((child) => child.kill("SIGTERM"));
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
await Promise.all(
  children.map(
    (child) =>
      new Promise((resolve, reject) => {
        child.once("error", reject);
        child.once("exit", (code) => {
          if (stopping || code === 0) resolve();
          else {
            stop();
            reject(new Error(`Worker exited: ${code}`));
          }
        });
      }),
  ),
);

