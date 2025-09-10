import "reflect-metadata";

import express from "express";
import { container } from "tsyringe";
import { GetBalanceUsecase } from "../../application/usecase/get-balance-usecase";
import type { ConfigService } from "../../shared/config/config.service";
import {
  cleanupContainer,
  initializeContainer,
  initializeQueryContainer,
} from "../../shared/di/container";
import { TOKENS } from "../../shared/di/tokens";
import { asyncHandler, errorHandler, notFoundHandler } from "../../shared/middleware/error-handler";

const app = express();
app.use(express.json());

// ヘルスチェック
app.get("/health", (_req, res) => {
  res.json({ status: "ok", service: "query-api" });
});

// 初期化と起動
export async function startQueryAPI(): Promise<void> {
  // DIコンテナを初期化
  await initializeContainer();
  await initializeQueryContainer();

  // DIコンテナから依存関係を解決
  const getBalanceUsecase = container.resolve<GetBalanceUsecase>(GetBalanceUsecase);
  const config = container.resolve<ConfigService>(TOKENS.CONFIG_SERVICE);

  // ルートハンドラーで使用できるようにクロージャでキャプチャ
  app.get(
    "/balance",
    asyncHandler(async (req, res) => {
      const accountId = req.query.account_id as string;
      const result = await getBalanceUsecase.execute(accountId);
      res.json(result);
    }),
  );

  // 404ハンドラー
  app.use(notFoundHandler);

  // エラーハンドラー（最後に設置）
  app.use(errorHandler);

  const PORT = config.getQueryApiPort();
  app.listen(PORT, () => {
    console.log(`Query API is running on http://localhost:${PORT}`);
  });
}

// エラーハンドリング
process.on("SIGTERM", async () => {
  console.log("SIGTERM received, shutting down gracefully...");
  await cleanupContainer();
  process.exit(0);
});

// サービスを起動
startQueryAPI().catch((error) => {
  console.error("Failed to start Query API:", error);
  process.exit(1);
});
