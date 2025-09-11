#!/usr/bin/env tsx

import { MongoClient } from "mongodb";
import mysql from "mysql2/promise";
import { ConfigService } from "../src/shared/config/config.service";

const config = ConfigService.getInstance();
const MONGO_URI = config.getMongoUri();
const mysqlConfig = config.getMysqlConfig();

async function initializeDatabase() {
  const mongoClient = new MongoClient(MONGO_URI);
  let mysqlConnection: mysql.Connection | null = null;

  try {
    console.log("🔄 データベース初期化を開始...\n");

    // MongoDB接続と初期化
    console.log("📦 MongoDB (Event Store) を初期化中...");
    await mongoClient.connect();
    const mongoDb = mongoClient.db();
    const eventsCollection = mongoDb.collection("events");

    // イベントコレクションをクリア
    const deleteResult = await eventsCollection.deleteMany({});
    console.log(`   ✅ ${deleteResult.deletedCount} 件のイベントを削除しました`);

    // インデックスを作成（パフォーマンス向上のため）
    await eventsCollection.createIndex({ accountId: 1, createdAt: 1 });
    await eventsCollection.createIndex({ createdAt: -1 });
    console.log("   ✅ インデックスを作成しました");

    // MySQL接続と初期化
    console.log("\n💾 MySQL (Read Model) を初期化中...");
    mysqlConnection = await mysql.createConnection({
      host: mysqlConfig.host,
      port: mysqlConfig.port,
      user: mysqlConfig.user,
      password: mysqlConfig.password,
      database: mysqlConfig.database,
    });

    // balancesテーブルを再作成
    console.log("   テーブルを再作成中...");

    // テーブルが存在する場合は削除
    await mysqlConnection.execute("DROP TABLE IF EXISTS balances");

    // テーブルを作成
    await mysqlConnection.execute(`
      CREATE TABLE balances (
        account_id VARCHAR(255) PRIMARY KEY,
        balance DECIMAL(10, 2) NOT NULL DEFAULT 0,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_updated_at (updated_at)
      )
    `);
    console.log("   ✅ balances テーブルを作成しました");

    // サンプルデータを挿入（オプション）
    const insertSample = process.argv.includes("--with-sample");
    if (insertSample) {
      console.log("\n📝 サンプルデータを作成中...");

      // MongoDB にサンプルイベントを挿入
      const sampleEvents = [
        {
          accountId: "sample-account-1",
          type: "deposit",
          amount: 1000,
          createdAt: new Date(),
        },
        {
          accountId: "sample-account-1",
          type: "withdraw",
          amount: 300,
          createdAt: new Date(),
        },
        {
          accountId: "sample-account-2",
          type: "deposit",
          amount: 500,
          createdAt: new Date(),
        },
      ];

      await eventsCollection.insertMany(sampleEvents);
      console.log(`   ✅ ${sampleEvents.length} 件のサンプルイベントを作成しました`);

      // MySQL にサンプル残高を挿入
      await mysqlConnection.execute(
        "INSERT INTO balances (account_id, balance) VALUES (?, ?), (?, ?)",
        ["sample-account-1", 700, "sample-account-2", 500],
      );
      console.log("   ✅ サンプル残高を作成しました");
    }

    console.log("\n✨ データベース初期化が完了しました！");

    // 最終状態を表示
    const eventCount = await eventsCollection.countDocuments();
    const [balanceRows] = await mysqlConnection.execute<mysql.RowDataPacket[]>(
      "SELECT COUNT(*) as count FROM balances",
    );

    console.log("\n📊 現在の状態:");
    console.log(`   MongoDB Events: ${eventCount} 件`);
    console.log(`   MySQL Balances: ${balanceRows[0].count} 件`);
  } catch (error) {
    console.error("\n❌ エラー:", error);
    process.exit(1);
  } finally {
    await mongoClient.close();
    if (mysqlConnection) {
      await mysqlConnection.end();
    }
  }
}

// 実行
initializeDatabase().catch(console.error);
