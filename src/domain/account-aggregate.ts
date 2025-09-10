import type { DepositEvent, DomainEvent, WithdrawEvent } from "./events.type";
import { InsufficientBalanceError, InvalidAmountError } from "../shared/errors";

export class AccountAggregate {
  private balance: number = 0;

  constructor(private accountId: string) {}

  public loadFromHistory(events: DomainEvent[]): void {
    this.balance = 0;

    for (const event of events) {
      this.apply(event);
    }
  }

  private apply(event: DomainEvent): void {
    switch (event.type) {
      case "deposit":
        this.balance += event.amount;
        break;
      case "withdraw":
        this.balance -= event.amount;
        break;
    }
  }

  public deposit(amount: number): Omit<DepositEvent, "id" | "createdAt"> {
    if (amount === undefined || amount === null) {
      throw new InvalidAmountError("Amount is required");
    }
    if (amount <= 0) {
      throw new InvalidAmountError("Deposit amount must be positive");
    }

    const event: Omit<DepositEvent, "id" | "createdAt"> = {
      accountId: this.accountId,
      type: "deposit",
      amount,
    };

    // applyメソッドは完全なイベントオブジェクトを期待するが、
    // id と createdAt はEventStoreで追加されるため、ここでは仮の値を使用
    const tempEvent: DepositEvent = {
      ...event,
      id: "",
      createdAt: new Date(),
    };
    this.apply(tempEvent);

    return event;
  }

  public withdraw(amount: number): Omit<WithdrawEvent, "id" | "createdAt"> {
    if (amount === undefined || amount === null) {
      throw new InvalidAmountError("Amount is required");
    }
    if (amount <= 0) {
      throw new InvalidAmountError("Withdraw amount must be positive");
    }

    if (this.balance < amount) {
      throw new InsufficientBalanceError(this.balance, amount);
    }

    const event: Omit<WithdrawEvent, "id" | "createdAt"> = {
      accountId: this.accountId,
      type: "withdraw",
      amount,
    };

    // applyメソッドは完全なイベントオブジェクトを期待するが、
    // id と createdAt はEventStoreで追加されるため、ここでは仮の値を使用
    const tempEvent: WithdrawEvent = {
      ...event,
      id: "",
      createdAt: new Date(),
    };
    this.apply(tempEvent);

    return event;
  }

  public getBalance(): number {
    return this.balance;
  }

  public getAccountId(): string {
    return this.accountId;
  }
}
