import "reflect-metadata";

import { container } from "tsyringe";
import { ProjectionService } from "../../infrastructure/projection-service";
import {
  cleanupContainer,
  initializeContainer,
  initializeQueryContainer,
} from "../../shared/di/container";

// エラーハンドリング
process.on("SIGTERM", async () => {
  console.log("SIGTERM received, shutting down gracefully...");
  await cleanupContainer();
  process.exit(0);
});

// 初期化と起動
async function startProjectionService(): Promise<void> {
  // DIコンテナを初期化
  await initializeContainer();
  await initializeQueryContainer();

  // DIコンテナからサービスを解決
  const service = container.resolve<ProjectionService>(ProjectionService);

  // サービスを起動
  await service.start();
}

// サービスを起動
startProjectionService().catch((error) => {
  console.error("Failed to start Projection Service:", error);
  process.exit(1);
});
