import type { DomainEvent } from "../../domain/events.type";
import type { IEventRepository } from "../../domain/repository/event-repository.interface";
import type { EventStore } from "../db/event-store";

export class EventRepository implements IEventRepository {
  constructor(private eventStore: EventStore) {}

  async save(event: Omit<DomainEvent, "id" | "createdAt">): Promise<DomainEvent> {
    return await this.eventStore.saveEvent(event);
  }

  async getEventsByAccountId(accountId: string): Promise<DomainEvent[]> {
    return await this.eventStore.getEventsByAccountId(accountId);
  }
}
