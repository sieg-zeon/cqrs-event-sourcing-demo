export interface Event {
  id: string;
  accountId: string;
  type: "deposit" | "withdraw";
  amount: number;
  createdAt: Date;
}

export interface DepositEvent extends Event {
  type: "deposit";
}

export interface WithdrawEvent extends Event {
  type: "withdraw";
}

export type DomainEvent = DepositEvent | WithdrawEvent;
