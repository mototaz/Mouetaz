import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  reporter: "list",
  use: { baseURL: "http://127.0.0.1:4321", headless: true },
  webServer: {
    command:
      "node node_modules/wrangler/bin/wrangler.js dev --config apps/portfolio/wrangler.jsonc --port 4321 --show-interactive-dev-session=false",
    url: "http://127.0.0.1:4321",
    reuseExistingServer: !process.env.CI,
  },
});
