import dotenv from "dotenv";
import { ProjectionService } from "../../infrastructure/projection-service";

dotenv.config();

// エラーハンドリング
process.on("SIGTERM", async () => {
  console.log("SIGTERM received, shutting down gracefully...");
  process.exit(0);
});

// サービスを起動
const service = new ProjectionService(
  process.env.REDIS_HOST!,
  parseInt(process.env.REDIS_PORT!),
  process.env.MYSQL_HOST!,
  parseInt(process.env.MYSQL_PORT!),
  process.env.MYSQL_USER!,
  process.env.MYSQL_PASSWORD!,
  process.env.MYSQL_DATABASE!,
);

service.start().catch((error) => {
  console.error("Failed to start Projection Service:", error);
  process.exit(1);
});
