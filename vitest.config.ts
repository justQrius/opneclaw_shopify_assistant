import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const repoRoot = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  resolve: {
    alias: [
      {
        find: "openclaw/plugin-sdk/account-id",
        replacement: path.join(repoRoot, "Reference", "openclaw", "src", "plugin-sdk", "account-id.ts"),
      },
      {
        find: "openclaw/plugin-sdk",
        replacement: path.join(repoRoot, "Reference", "openclaw", "src", "plugin-sdk", "index.ts"),
      },
    ],
  },
  test: {
    include: [
      "extensions/**/*.test.ts",
    ],
    exclude: [
      "**/node_modules/**",
      "**/*.e2e.test.ts",
      "Reference/**",
    ],
  },
});
