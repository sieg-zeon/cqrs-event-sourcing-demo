import "reflect-metadata";

import { container } from "tsyringe";
import type { BalanceProjectionHandler } from "../../application/event-handlers/balance-projection-handler";
import type { EventBus } from "../../infrastructure/event-bus";
import {
  cleanupContainer,
  initializeContainer,
  initializeQueryContainer,
} from "../../shared/di/container";
import { TOKENS } from "../../shared/di/tokens";

// グローバル変数でEventBusを保持（クリーンアップ用）
let eventBus: EventBus | null = null;

// エラーハンドリング
process.on("SIGTERM", async () => {
  console.log("SIGTERM received, shutting down gracefully...");
  if (eventBus) {
    await eventBus.close();
  }
  await cleanupContainer();
  process.exit(0);
});

// 初期化と起動
async function startProjectionService(): Promise<void> {
  console.log("Starting Projection Service...");

  // DIコンテナを初期化
  await initializeContainer();
  await initializeQueryContainer();

  // DIコンテナから依存関係を解決
  eventBus = container.resolve<EventBus>(TOKENS.EVENT_BUS);
  const balanceProjectionHandler = container.resolve<BalanceProjectionHandler>(
    TOKENS.BALANCE_PROJECTION_HANDLER,
  );

  // EventBusに接続
  await eventBus.connect();

  // イベントの購読を開始
  await eventBus.subscribe("all", async (event) => {
    try {
      await balanceProjectionHandler.handleEvent(event);
      console.log(`Processed ${event.type} event for account ${event.accountId}`);
    } catch (error) {
      console.error("Error processing event:", error);
    }
  });

  console.log("Projection Service is running and listening for events...");
}

// サービスを起動
startProjectionService().catch((error) => {
  console.error("Failed to start Projection Service:", error);
  process.exit(1);
});
