import "reflect-metadata";

import express from "express";
import { container } from "tsyringe";
import { DepositUsecase } from "../../application/usecase/deposit-usecase";
import { WithdrawUsecase } from "../../application/usecase/withdraw-usecase";
import type { ConfigService } from "../../shared/config/config.service";
import { cleanupContainer, initializeContainer } from "../../shared/di/container";
import { TOKENS } from "../../shared/di/tokens";
import { asyncHandler, errorHandler, notFoundHandler } from "../../shared/middleware/error-handler";

const app = express();
app.use(express.json());

// ヘルスチェック
app.get("/health", (_req, res) => {
  res.json({ status: "ok", service: "command-api" });
});

// 初期化と起動
export async function startCommandAPI(): Promise<void> {
  // DIコンテナを初期化
  await initializeContainer();

  // DIコンテナから依存関係を解決
  const depositUsecase = container.resolve<DepositUsecase>(DepositUsecase);
  const withdrawUsecase = container.resolve<WithdrawUsecase>(WithdrawUsecase);
  const config = container.resolve<ConfigService>(TOKENS.CONFIG_SERVICE);

  // ルートハンドラーで使用できるようにクロージャでキャプチャ
  app.post(
    "/deposit",
    asyncHandler(async (req, res) => {
      const { account_id, amount } = req.body;
      const result = await depositUsecase.execute(account_id, amount);
      res.json(result);
    }),
  );

  app.post(
    "/withdraw",
    asyncHandler(async (req, res) => {
      const { account_id, amount } = req.body;
      const result = await withdrawUsecase.execute(account_id, amount);
      res.json(result);
    }),
  );

  // 404ハンドラー
  app.use(notFoundHandler);

  // エラーハンドラー（最後に設置）
  app.use(errorHandler);

  const PORT = config.getCommandApiPort();
  app.listen(PORT, () => {
    console.log(`Command API is running on http://localhost:${PORT}`);
  });
}

// エラーハンドリング
process.on("SIGTERM", async () => {
  console.log("SIGTERM received, shutting down gracefully...");
  await cleanupContainer();
  process.exit(0);
});

// サービスを起動
startCommandAPI().catch((error) => {
  console.error("Failed to start Command API:", error);
  process.exit(1);
});
