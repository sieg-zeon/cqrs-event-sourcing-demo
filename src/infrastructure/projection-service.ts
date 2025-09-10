import type mysql from "mysql2/promise";
import type { IProjectionService } from "../application/projection-service/projection-service.interface";
import type { DomainEvent } from "../domain/events.type";
import { ReadModel } from "./db/read-model";
import { EventBus } from "./event-bus";

export class ProjectionService implements IProjectionService {
  private eventBus: EventBus;
  private readModel: ReadModel;
  private connection: mysql.Connection | null = null;

  constructor(
    redisHost: string,
    redisPort: number,
    mysqlHost: string,
    mysqlPort: number,
    mysqlUser: string,
    mysqlPassword: string,
    mysqlDatabase: string,
  ) {
    this.eventBus = new EventBus(redisHost, redisPort);
    this.readModel = new ReadModel(mysqlHost, mysqlPort, mysqlUser, mysqlPassword, mysqlDatabase);
  }

  private async updateBalance(connection: mysql.Connection, event: DomainEvent): Promise<void> {
    // 現在の残高を取得
    const [rows] = await connection.execute(
      "SELECT balance FROM balances WHERE account_id = :accountId",
      { accountId: event.accountId },
    );

    interface BalanceRow {
      balance: string;
    }

    let currentBalance = 0;
    if (Array.isArray(rows) && rows.length > 0) {
      const result = rows as BalanceRow[];
      currentBalance = parseFloat(result[0].balance);
    }

    // 新しい残高を計算
    let newBalance: number;
    if (event.type === "deposit") {
      newBalance = currentBalance + event.amount;
    } else {
      newBalance = currentBalance - event.amount;
    }

    // 残高を更新
    await connection.execute(
      `INSERT INTO balances (account_id, balance, updated_at) 
       VALUES (:accountId, :balance, NOW()) 
       ON DUPLICATE KEY UPDATE 
       balance = VALUES(balance), 
       updated_at = VALUES(updated_at)`,
      {
        accountId: event.accountId,
        balance: newBalance,
      },
    );

    console.log(`Updated balance for account ${event.accountId}: ${newBalance}`);
  }

  async start(): Promise<void> {
    console.log("Starting Projection Service...");

    // 接続を確立
    await this.eventBus.connect();
    this.connection = await this.readModel.connect();

    // イベントの購読を開始
    await this.eventBus.subscribe("all", async (event) => {
      try {
        if (!this.connection) {
          throw new Error("Database connection not established");
        }
        await this.updateBalance(this.connection, event);
        console.log(`Processed ${event.type} event for account ${event.accountId}`);
      } catch (error) {
        console.error("Error processing event:", error);
      }
    });

    console.log("Projection Service is running and listening for events...");
  }

  async stop(): Promise<void> {
    await this.eventBus.close();
    await this.readModel.close();
  }
}
