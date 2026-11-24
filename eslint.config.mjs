import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Nested git worktrees (local-only, gitignored): each holds a full copy of
    // this repo plus its own node_modules, so linting from the primary tree
    // would descend into them. Not present in CI checkouts.
    ".claude/**",
  ]),
  // Core-web-vitals turns on `react/no-unescaped-entities` as an error,
  // but the codebase has apostrophes in JSX text throughout. Downgrade to
  // warning so existing content isn't flagged as a blocking error.
  {
    rules: {
      "react/no-unescaped-entities": "warn",
    },
  },
]);

export default eslintConfig;
