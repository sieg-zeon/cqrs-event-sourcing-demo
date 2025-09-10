import type mysql from "mysql2/promise";

export interface IBalanceQueryService {
  getBalance(connection: mysql.Connection, accountId: string): Promise<number | null>;
}
