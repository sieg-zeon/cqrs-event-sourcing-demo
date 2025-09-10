import dotenv from "dotenv";
import express from "express";
import type mysql from "mysql2/promise";
import { GetBalanceUsecase } from "../../application/usecase/get-balance-usecase";
import { ReadModel } from "../../infrastructure/db/read-model";
import { BalanceQueryService } from "../../infrastructure/query-service/balance-query-service";

dotenv.config();

const app = express();
app.use(express.json());

// 依存関係の初期化
const readModel = new ReadModel(
  process.env.MYSQL_HOST!,
  parseInt(process.env.MYSQL_PORT!),
  process.env.MYSQL_USER!,
  process.env.MYSQL_PASSWORD!,
  process.env.MYSQL_DATABASE!,
);
const balanceQueryService = new BalanceQueryService();
let connection: mysql.Connection;
let getBalanceUsecase: GetBalanceUsecase;

// ヘルスチェック
app.get("/health", (_req, res) => {
  res.json({ status: "ok", service: "query-api" });
});

// 残高照会エンドポイント
app.get("/balance", async (req, res) => {
  try {
    const accountId = req.query.account_id as string;
    const result = await getBalanceUsecase.execute(accountId);
    res.json(result);
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    res.status(400).json({ error: errorMessage });
  }
});

// 初期化と起動
export async function startQueryAPI(): Promise<void> {
  connection = await readModel.connect();
  getBalanceUsecase = new GetBalanceUsecase(connection, balanceQueryService);

  const PORT = process.env.QUERY_API_PORT || 3002;
  app.listen(PORT, () => {
    console.log(`Query API is running on http://localhost:${PORT}`);
  });
}

// エラーハンドリング
process.on("SIGTERM", async () => {
  console.log("SIGTERM received, shutting down gracefully...");
  await readModel.close();
  process.exit(0);
});

// サービスを起動
startQueryAPI().catch((error) => {
  console.error("Failed to start Query API:", error);
  process.exit(1);
});
