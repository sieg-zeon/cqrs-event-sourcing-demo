import type mysql from "mysql2/promise";
import { inject, injectable } from "tsyringe";
import { EVENT_TYPES } from "../../domain/events.constants";
import type { DomainEvent } from "../../domain/events.type";
import type { IProjectionRepository } from "../../domain/repository/projection-repository.interface";
import { TOKENS } from "../../shared/di/tokens";
import type { IBalanceQueryService } from "../query-service/balance-query-service.interface";

@injectable()
export class BalanceProjectionHandler {
  constructor(
    @inject(TOKENS.PROJECTION_REPOSITORY) private repository: IProjectionRepository,
    @inject(TOKENS.BALANCE_QUERY_SERVICE) private queryService: IBalanceQueryService,
    @inject(TOKENS.MYSQL_CONNECTION) private connection: mysql.Connection,
  ) {}

  async handleEvent(event: DomainEvent): Promise<void> {
    const currentBalance =
      (await this.queryService.getBalance(this.connection, event.accountId)) ?? 0;
    const newBalance = this.calculateNewBalance(currentBalance, event);
    await this.repository.updateBalance(event.accountId, newBalance);
  }

  private calculateNewBalance(currentBalance: number, event: DomainEvent): number {
    if (event.type === EVENT_TYPES.DEPOSIT) {
      return currentBalance + event.amount;
    } else {
      return currentBalance - event.amount;
    }
  }
}
