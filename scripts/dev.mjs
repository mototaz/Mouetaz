import { spawn } from "node:child_process";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const apps = [
  ["portfolio", "4321"],
  ["dash", "5173"],
  ["scheduler", "8788"],
];
const root = fileURLToPath(new URL("../", import.meta.url));
const wrangler = resolve(root, "node_modules/wrangler/bin/wrangler.js");
let stopping = false;
const children = apps.map(([name, port]) =>
  spawn(
    process.execPath,
    [
      wrangler,
      "dev",
      "--config",
      `apps/${name}/wrangler.jsonc`,
      "--port",
      port,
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
