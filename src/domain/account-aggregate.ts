import { InsufficientBalanceError, InvalidAmountError } from "../shared/errors";
import { AggregateRoot } from "./base/aggregate-root";
import { EVENT_TYPES } from "./events.constants";
import type { DepositEvent, DomainEvent, WithdrawEvent } from "./events.type";

export class AccountAggregate extends AggregateRoot<DomainEvent> {
  private balance: number = 0;

  constructor(private accountId: string) {
    super();
  }

  public loadFromHistory(events: DomainEvent[]): void {
    this.balance = 0;
    super.loadFromHistory(events);
  }

  protected apply(event: DomainEvent): void {
    switch (event.type) {
      case EVENT_TYPES.DEPOSIT:
        this.balance += event.amount;
        break;
      case EVENT_TYPES.WITHDRAW:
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
      type: EVENT_TYPES.DEPOSIT,
      amount,
    };

    this.addEvent(event);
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
      type: EVENT_TYPES.WITHDRAW,
      amount,
    };

    this.addEvent(event);
    return event;
  }

  public getBalance(): number {
    return this.balance;
  }

  public getAccountId(): string {
    return this.accountId;
  }
}
