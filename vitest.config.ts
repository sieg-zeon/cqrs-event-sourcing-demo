import { defineConfig } from "vitest/config";

const isE2E = process.env.TEST_TYPE === "e2e";

export default defineConfig({
  test: {
    globals: true,
    environment: "node",
    testTimeout: isE2E ? 20000 : 10000,
    hookTimeout: isE2E ? 60000 : 10000,
    include: ["tests/**/*.test.ts"],
    coverage: {
      provider: "v8",
      reporter: ["text", "json", "html"],
      exclude: [
        "node_modules/**",
        "tests/**",
        "*.config.ts",
        "*.config.js",
        "scripts/**",
        "src/infrastructure/**",
        "src/presentation/**",
        "**/*.interface.ts",
        "**/*.type.ts",
      ],
    },
    poolOptions: {
      threads: {
        singleThread: true,
      },
    },
    setupFiles: isE2E ? ["./tests/setup.ts"] : [],
  },
});
