import type { EventType } from "./events.constants";
import type { EVENT_TYPES } from "./events.constants";

export interface Event {
  id: string;
  accountId: string;
  type: EventType;
  amount: number;
  createdAt: Date;
}

export interface DepositEvent extends Event {
  type: typeof EVENT_TYPES.DEPOSIT;
}

export interface WithdrawEvent extends Event {
  type: typeof EVENT_TYPES.WITHDRAW;
}

export type DomainEvent = DepositEvent | WithdrawEvent;
