import dotenv from "dotenv";
import express from "express";
import { DepositUsecase } from "../../application/usecase/deposit-usecase";
import { WithdrawUsecase } from "../../application/usecase/withdraw-usecase";
import { EventStore } from "../../infrastructure/db/event-store";
import { EventBus } from "../../infrastructure/event-bus";
import { EventRepository } from "../../infrastructure/repository/event-repository";

dotenv.config();

const app = express();
app.use(express.json());

// 依存関係の初期化
const eventStore = new EventStore(process.env.MONGO_URI!);
const eventBus = new EventBus(process.env.REDIS_HOST!, parseInt(process.env.REDIS_PORT!));
const eventRepository = new EventRepository(eventStore);

// Usecaseの初期化
const depositUsecase = new DepositUsecase(eventRepository, eventBus);
const withdrawUsecase = new WithdrawUsecase(eventRepository, eventBus);

// ヘルスチェック
app.get("/health", (_req, res) => {
  res.json({ status: "ok", service: "command-api" });
});

// 入金エンドポイント
app.post("/deposit", async (req, res) => {
  try {
    const { account_id, amount } = req.body;
    const result = await depositUsecase.execute(account_id, amount);
    res.json(result);
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    res.status(400).json({ error: errorMessage });
  }
});

// 出金エンドポイント
app.post("/withdraw", async (req, res) => {
  try {
    const { account_id, amount } = req.body;
    const result = await withdrawUsecase.execute(account_id, amount);
    res.json(result);
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    res.status(400).json({ error: errorMessage });
  }
});

// 初期化と起動
export async function startCommandAPI(): Promise<void> {
  await eventStore.connect();
  await eventBus.connect();

  const PORT = process.env.COMMAND_API_PORT || 3001;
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
