#!/usr/bin/env tsx

import { MongoClient } from "mongodb";
import mysql from "mysql2/promise";
import { ConfigService } from "../src/shared/config/config.service";

// Get configuration from ConfigService
const config = ConfigService.getInstance();
const MONGO_URI = config.getMongoUri();
const mysqlConfig = config.getMysqlConfig();

interface EventDocument {
  _id: string;
  accountId: string;
  type: string;
  amount: number;
  createdAt: Date;
}

async function checkMongoDBStatus(): Promise<void> {
  console.log("\n📊 MongoDB (Event Store) Status");
  console.log("================================");

  const client = new MongoClient(MONGO_URI);

  try {
    await client.connect();
    console.log("✅ Connection: Success");

    const db = client.db();
    const collection = db.collection<EventDocument>("events");

    // Get total count
    const totalEvents = await collection.countDocuments();
    console.log(`📝 Total Events: ${totalEvents}`);

    // Get unique accounts
    const accounts = await collection.distinct("accountId");
    console.log(`👥 Unique Accounts: ${accounts.length}`);

    // Get event type breakdown
    const eventTypes = await collection
      .aggregate([
        {
          $group: {
            _id: "$type",
            count: { $sum: 1 },
          },
        },
      ])
      .toArray();

    if (eventTypes.length > 0) {
      console.log("\n📈 Event Type Breakdown:");
      eventTypes.forEach((type) => {
        console.log(`   - ${type._id}: ${type.count} events`);
      });
    }

    // Get latest events
    const latestEvents = await collection.find().sort({ createdAt: -1 }).limit(5).toArray();

    if (latestEvents.length > 0) {
      console.log("\n🕐 Latest 5 Events:");
      latestEvents.forEach((event) => {
        const date = event.createdAt.toISOString().split("T")[0];
        const time = event.createdAt.toISOString().split("T")[1].split(".")[0];
        console.log(
          `   [${date} ${time}] ${event.type}: ${event.accountId} - Amount: ${event.amount}`,
        );
      });
    }
  } catch (error) {
    console.error("❌ Connection: Failed");
    console.error(`   Error: ${error instanceof Error ? error.message : String(error)}`);
  } finally {
    await client.close();
  }
}

async function checkMySQLStatus(): Promise<void> {
  console.log("\n💾 MySQL (Read Model) Status");
  console.log("================================");

  let connection: mysql.Connection | null = null;

  try {
    connection = await mysql.createConnection({
      host: mysqlConfig.host,
      port: mysqlConfig.port,
      user: mysqlConfig.user,
      password: mysqlConfig.password,
      database: mysqlConfig.database,
    });

    console.log("✅ Connection: Success");

    // Check if balances table exists
    const [tables] = await connection.execute<mysql.RowDataPacket[]>("SHOW TABLES LIKE 'balances'");

    if (tables.length === 0) {
      console.log("⚠️  Balances table does not exist");
      return;
    }

    // Get all accounts for table display first
    const [allAccounts] = await connection.execute<mysql.RowDataPacket[]>(
      "SELECT account_id, balance, updated_at FROM balances ORDER BY updated_at DESC",
    );

    if (allAccounts.length > 0) {
      console.log("\n📋 Current Balance Table:");
      console.log(
        "┌─────────────────────────────────────────────────┬──────────────┬─────────────────────┐",
      );
      console.log(
        "│ Account ID                                      │ Balance      │ Last Updated        │",
      );
      console.log(
        "├─────────────────────────────────────────────────┼──────────────┼─────────────────────┤",
      );

      allAccounts.forEach((account) => {
        const accountId = account.account_id.padEnd(47);
        const balance = parseFloat(account.balance).toFixed(2).padStart(12);
        const date = new Date(account.updated_at).toISOString().replace("T", " ").substring(0, 19);
        console.log(`│ ${accountId} │ ${balance} │ ${date} │`);
      });

      console.log(
        "└─────────────────────────────────────────────────┴──────────────┴─────────────────────┘",
      );
    } else {
      console.log("\n⚠️  No accounts found in the database");
    }

    // Get statistics
    const [countResult] = await connection.execute<mysql.RowDataPacket[]>(
      "SELECT COUNT(*) as count FROM balances",
    );
    const totalAccounts = countResult[0].count;

    if (totalAccounts > 0) {
      console.log("\n📊 Summary Statistics:");
      console.log(`👥 Total Accounts: ${totalAccounts}`);

      // Get total balance
      const [sumResult] = await connection.execute<mysql.RowDataPacket[]>(
        "SELECT SUM(balance) as total FROM balances",
      );
      const totalBalance = sumResult[0].total || 0;
      console.log(`💰 Total Balance: ${totalBalance}`);

      // Get balance statistics
      const [statsResult] = await connection.execute<mysql.RowDataPacket[]>(
        "SELECT MIN(balance) as min, MAX(balance) as max, AVG(balance) as avg FROM balances",
      );
      const stats = statsResult[0];
      console.log(`📈 Balance Range:`);
      console.log(`   - Minimum: ${stats.min}`);
      console.log(`   - Maximum: ${stats.max}`);
      console.log(`   - Average: ${parseFloat(stats.avg).toFixed(2)}`);
    }
  } catch (error) {
    console.error("❌ Connection: Failed");
    console.error(`   Error: ${error instanceof Error ? error.message : String(error)}`);
  } finally {
    if (connection) {
      await connection.end();
    }
  }
}

async function main(): Promise<void> {
  console.log("🔍 CQRS + Event Sourcing - Database Status Check");
  console.log("=================================================");
  console.log(`📅 Timestamp: ${new Date().toISOString()}`);

  try {
    await checkMongoDBStatus();
    await checkMySQLStatus();

    console.log("\n✨ Status check complete!");
  } catch (error) {
    console.error("\n❌ Error during status check:", error);
    process.exit(1);
  }
}

// Run the status check
main().catch(console.error);
