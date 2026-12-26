import { afterAll, beforeAll } from "vite-plus/test";
import { serverManager } from "./helpers/server-manager";

// E2Eテストの場合のみサーバーを起動
if (process.env.TEST_TYPE === "e2e") {
  // テスト環境のセットアップ
  beforeAll(async () => {
    console.log("🧪 E2E tests starting...");

    // サーバーを自動起動
    await serverManager.startAllServices();
  }, 60000); // サーバー起動に時間がかかる場合があるため、タイムアウトを60秒に設定

  afterAll(async () => {
    console.log("✅ E2E tests completed");

    // テスト終了後にサーバーを停止
    await serverManager.stopAll();
  });
}
