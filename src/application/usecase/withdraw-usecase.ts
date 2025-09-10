import { inject, injectable } from "tsyringe";
import { AccountAggregate } from "../../domain/account-aggregate";
import type { IEventRepository } from "../../domain/repository/event-repository.interface";
import type { EventBus } from "../../infrastructure/event-bus";
import { TOKENS } from "../../shared/di/tokens";
import { RequiredFieldError } from "../../shared/errors";

@injectable()
export class WithdrawUsecase {
  constructor(
    @inject(TOKENS.EVENT_REPOSITORY) private eventRepository: IEventRepository,
    @inject(TOKENS.EVENT_BUS) private eventBus: EventBus,
  ) {}

  async execute(
    accountId: string,
    amount: number,
  ): Promise<{ success: boolean; balance: number; event: object }> {
    // 入力検証
    if (!accountId) {
      throw new RequiredFieldError("account_id");
    }

    // イベント履歴を取得
    const events = await this.eventRepository.getEventsByAccountId(accountId);

    // Aggregateを再構築
    const aggregate = new AccountAggregate(accountId);
    aggregate.loadFromHistory(events);

    // 出金処理（残高チェックはAggregate内で行われる）
    const event = aggregate.withdraw(amount);

    // イベントを保存
    const savedEvent = await this.eventRepository.save(event);

    // イベントを発行
    await this.eventBus.publish(savedEvent);

    return {
      success: true,
      balance: aggregate.getBalance(),
      event,
    };
  }
}
