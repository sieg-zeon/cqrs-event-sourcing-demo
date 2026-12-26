import { defineConfig } from "vite-plus";

const isE2E = process.env.TEST_TYPE === "e2e";

export default defineConfig({
  // `vp run <タスク名>` で実行する。結果は既定でキャッシュされ、入力が変わらなければ再実行されない
  run: {
    tasks: {
      // 整形、lint、型チェックをまとめて行う
      check: "vp check",
      // 整形と lint の違反を自動修正する
      "check:fix": { command: "vp check --fix", cache: false },

      // ユニットテストと E2E テストを順に実行する
      test: { command: ["vp run test:unit", "vp run test:e2e"], cache: false },
      "test:unit": "vp test run tests/unit",
      "test:watch": { command: "vp test watch tests/unit", cache: false },
      "test:coverage": { command: "vp test run tests/unit --coverage", cache: false },
      // 各サービスを起動して検証する。先に docker:up が必要
      "test:e2e": { command: "TEST_TYPE=e2e vp test run tests/e2e", cache: false },
      // 起動中のサービスに対して、一連の操作を自動で実行する
      "test:scenario": { command: "tsx scripts/test-scenario.ts", cache: false },

      // 全サービスをまとめて起動する。先に docker:up が必要
      dev: { command: "tsx scripts/start-all-services.ts", cache: false },
      "dev:command": { command: "tsx watch src/presentation/api/command-api.ts", cache: false },
      "dev:query": { command: "tsx watch src/presentation/api/query-api.ts", cache: false },
      "dev:projection": {
        command: "tsx watch src/presentation/api/projection-service-entry.ts",
        cache: false,
      },
      build: "tsc",

      // MySQL、MongoDB、Redis のコンテナを操作する
      "docker:up": { command: "docker-compose up -d", cache: false },
      "docker:down": { command: "docker-compose down", cache: false },
      "docker:logs": { command: "docker-compose logs -f", cache: false },

      // DB の状態を扱うため、キャッシュせず毎回実行する
      "db:status": { command: "tsx scripts/check-db-status.ts", cache: false },
      "db:init": { command: "tsx scripts/init-db.ts", cache: false },
      // サンプルデータ付きで初期化する
      "db:init:sample": { command: "tsx scripts/init-db.ts --with-sample", cache: false },
    },
  },
  lint: {
    options: { typeAware: true, typeCheck: true },
    plugins: ["oxc", "typescript", "unicorn"],
    categories: { correctness: "error" },
    ignorePatterns: ["dist/**", "build/**", "*.config.js", "coverage/**"],
    // correctness に含まれないが、ESLint と typescript-eslint の recommended にあるルール
    rules: {
      "no-array-constructor": "error",
      "no-case-declarations": "error",
      "no-empty": "error",
      "no-fallthrough": "error",
      "no-prototype-builtins": "error",
      "no-regex-spaces": "error",
      "no-unexpected-multiline": "error",
      "no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
      "no-var": "error",
      "prefer-const": "error",
      "prefer-rest-params": "error",
      "prefer-spread": "error",
      "typescript/ban-ts-comment": "error",
      "typescript/consistent-type-imports": ["error", { prefer: "type-imports" }],
      "typescript/no-empty-object-type": "error",
      "typescript/no-explicit-any": "error",
      "typescript/no-namespace": "error",
      "typescript/no-require-imports": "error",
      "typescript/no-unnecessary-type-constraint": "error",
      "typescript/no-unsafe-function-type": "error",
      // correctness に含まれるが、既存のコードに違反があるため無効にする
      "typescript/no-floating-promises": "off",
      "typescript/unbound-method": "off",
    },
  },
  fmt: {
    printWidth: 100,
    sortPackageJson: false,
    ignorePatterns: [
      // git のグローバル設定で除外されるファイルは、自動では対象から外れない
      ".claude/settings.local.json",
      "dist",
      "coverage",
      "pnpm-lock.yaml",
    ],
  },
  test: {
    // Vitest 5 で既定が true になった。以前と同じ動作を保つ
    clearMocks: false,
    globals: true,
    environment: "node",
    testTimeout: isE2E ? 20000 : 10000,
    hookTimeout: isE2E ? 60000 : 10000,
    include: ["tests/**/*.test.ts"],
    coverage: {
      provider: "v8",
      reporter: ["text", "json", "html"],
      // 指定しないと、テストで読み込まれないファイルが集計から外れる
      include: ["src/**/*.ts"],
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
    setupFiles: isE2E ? ["./tests/setup.ts"] : [],
  },
});
