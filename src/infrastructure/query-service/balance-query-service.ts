import type mysql from "mysql2/promise";
import type { IBalanceQueryService } from "../../application/query-service/balance-query-service.interface";

export class BalanceQueryService implements IBalanceQueryService {
  async getBalance(connection: mysql.Connection, accountId: string): Promise<number | null> {
    const [rows] = await connection.execute(
      "SELECT balance FROM balances WHERE account_id = :accountId",
      { accountId },
    );

    interface BalanceRow {
      balance: string;
    }

    if (!Array.isArray(rows) || rows.length === 0) {
      return null;
    }

    const result = rows as BalanceRow[];
    return parseFloat(result[0].balance);
  }
}
