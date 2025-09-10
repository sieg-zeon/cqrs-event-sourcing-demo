import { BaseError } from "./base-error";

export class DomainError extends BaseError {
  constructor(message: string) {
    super(message, 400, true);
    this.name = "DomainError";
  }
}

export class InsufficientBalanceError extends DomainError {
  public readonly currentBalance: number;
  public readonly requestedAmount: number;

  constructor(currentBalance: number, requestedAmount: number) {
    super(
      `Insufficient balance. Current balance: ${currentBalance}, Requested: ${requestedAmount}`,
    );
    this.name = "InsufficientBalanceError";
    this.currentBalance = currentBalance;
    this.requestedAmount = requestedAmount;
  }
}

export class InvalidAmountError extends DomainError {
  constructor(message: string) {
    super(message);
    this.name = "InvalidAmountError";
  }
}

export class AccountNotFoundError extends DomainError {
  public readonly accountId: string;

  constructor(accountId: string) {
    super(`Account not found: ${accountId}`);
    this.name = "AccountNotFoundError";
    this.accountId = accountId;
  }
}
