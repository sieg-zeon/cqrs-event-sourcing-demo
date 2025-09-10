import express from "express";
import { DepositUsecase } from "../../application/usecase/deposit-usecase";
import { WithdrawUsecase } from "../../application/usecase/withdraw-usecase";
import { EventStore } from "../../infrastructure/db/event-store";
import { EventBus } from "../../infrastructure/event-bus";
import { EventRepository } from "../../infrastructure/repository/event-repository";
import { ConfigService } from "../../shared/config/config.service";
import { asyncHandler, errorHandler, notFoundHandler } from "../../shared/middleware/error-handler";

const app = express();
app.use(express.json());

// 設定の取得
const config = ConfigService.getInstance();

// 依存関係の初期化
const eventStore = new EventStore(config.getMongoUri());
const redisConfig = config.getRedisConfig();
const eventBus = new EventBus(redisConfig.host, redisConfig.port);
const eventRepository = new EventRepository(eventStore);

// Usecaseの初期化
const depositUsecase = new DepositUsecase(eventRepository, eventBus);
const withdrawUsecase = new WithdrawUsecase(eventRepository, eventBus);

// ヘルスチェック
app.get("/health", (_req, res) => {
  res.json({ status: "ok", service: "command-api" });
});

// 入金エンドポイント
app.post(
  "/deposit",
  asyncHandler(async (req, res) => {
    const { account_id, amount } = req.body;
    const result = await depositUsecase.execute(account_id, amount);
    res.json(result);
  }),
);

// 出金エンドポイント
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

// 初期化と起動
export async function startCommandAPI(): Promise<void> {
  await eventStore.connect();
  await eventBus.connect();

  const PORT = config.getCommandApiPort();
  app.listen(PORT, () => {
    console.log(`Command API is running on http://localhost:${PORT}`);
  });
}

// エラーハンドリング
process.on("SIGTERM", async () => {
  console.log("SIGTERM received, shutting down gracefully...");
  await eventStore.close();
  await eventBus.close();
  process.exit(0);
});

// サービスを起動
startCommandAPI().catch((error) => {
  console.error("Failed to start Command API:", error);
  process.exit(1);
});
