import express from "express";
import type mysql from "mysql2/promise";
import { GetBalanceUsecase } from "../../application/usecase/get-balance-usecase";
import { ReadModel } from "../../infrastructure/db/read-model";
import { BalanceQueryService } from "../../infrastructure/query-service/balance-query-service";
import { ConfigService } from "../../shared/config/config.service";
import { asyncHandler, errorHandler, notFoundHandler } from "../../shared/middleware/error-handler";

const app = express();
app.use(express.json());

// 設定の取得
const config = ConfigService.getInstance();
const mysqlConfig = config.getMysqlConfig();

// 依存関係の初期化
const readModel = new ReadModel(
  mysqlConfig.host,
  mysqlConfig.port,
  mysqlConfig.user,
  mysqlConfig.password,
  mysqlConfig.database,
);
const balanceQueryService = new BalanceQueryService();
let connection: mysql.Connection;
let getBalanceUsecase: GetBalanceUsecase;

// ヘルスチェック
app.get("/health", (_req, res) => {
  res.json({ status: "ok", service: "query-api" });
});

// 残高照会エンドポイント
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

// 初期化と起動
export async function startQueryAPI(): Promise<void> {
  connection = await readModel.connect();
  getBalanceUsecase = new GetBalanceUsecase(connection, balanceQueryService);

  const PORT = config.getQueryApiPort();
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
