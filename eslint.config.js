import eslint from "@eslint/js";
import tseslint from "typescript-eslint";
import globals from "globals";

export default tseslint.config(
  {
    ignores: [
      "**/dist/**",
      "**/node_modules/**",
      "**/.wrangler/**",
      "work/**",
      "apps/dash/worker-configuration.d.ts",
      "pnpm-lock.yaml",
      "docs/spec/**",
    ],
  },
  eslint.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["**/*.js", "**/*.mjs", "**/*.ts"],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
    rules: {
      "no-console": "error",
      "no-warning-comments": ["error", { terms: ["TODO", "FIXME"] }],
    },
  },
);
