import type mysql from "mysql2/promise";
import { inject, injectable } from "tsyringe";
import type { IProjectionRepository } from "../../domain/repository/projection-repository.interface";

import { TOKENS } from "../../shared/di/tokens";

@injectable()
export class ProjectionRepository implements IProjectionRepository {
  constructor(@inject(TOKENS.MYSQL_CONNECTION) private connection: mysql.Connection) {}

  async updateBalance(accountId: string, balance: number): Promise<void> {
    await this.connection.execute(
      `INSERT INTO balances (account_id, balance, updated_at) 
       VALUES (:accountId, :balance, NOW()) 
       ON DUPLICATE KEY UPDATE 
       balance = VALUES(balance), 
       updated_at = VALUES(updated_at)`,
      {
        accountId,
        balance,
      },
    );
  }
}
