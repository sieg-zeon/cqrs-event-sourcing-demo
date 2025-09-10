import type mysql from "mysql2/promise";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../shared/di/tokens";
import type { IBalanceQueryService } from "../query-service/balance-query-service.interface";

@injectable()
export class GetBalanceUsecase {
  constructor(
    @inject(TOKENS.MYSQL_CONNECTION) private connection: mysql.Connection,
    @inject(TOKENS.BALANCE_QUERY_SERVICE) private balanceQueryService: IBalanceQueryService,
  ) {}

  async execute(
    accountId: string,
  ): Promise<{ account_id: string; balance: number; message?: string }> {
    // 入力検証
    if (!accountId) {
      throw new Error("Account ID is required");
    }

    // QueryServiceから残高を取得
    const balance = await this.balanceQueryService.getBalance(this.connection, accountId);

    if (balance === null || balance === undefined) {
      return {
        account_id: accountId,
        balance: 0,
        message: "Account not found. Balance is 0.",
      };
    }

    return {
      account_id: accountId,
      balance,
    };
  }
}
