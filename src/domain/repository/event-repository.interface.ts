import type { DomainEvent } from "../events.type";

export interface IEventRepository {
  save(event: Omit<DomainEvent, "id" | "createdAt">): Promise<DomainEvent>;
  getEventsByAccountId(accountId: string): Promise<DomainEvent[]>;
}
