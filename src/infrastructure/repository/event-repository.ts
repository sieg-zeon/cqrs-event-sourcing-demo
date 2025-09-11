import type { Collection, Db, MongoClient } from "mongodb";
import { v4 as uuidv4 } from "uuid";
import type { DomainEvent } from "../../domain/events.type";
import type { IEventRepository } from "../../domain/repository/event-repository.interface";
import type { DomainEventDocument, InsertableDomainEvent } from "../db/mongodb.types";
import { MongoDocumentConverter } from "../db/mongodb.types";

export class EventRepository implements IEventRepository {
  private db: Db;
  private eventsCollection: Collection<InsertableDomainEvent>;

  constructor(private client: MongoClient) {
    this.db = this.client.db("event_store");
    this.eventsCollection = this.db.collection<InsertableDomainEvent>("events");
  }

  async save(event: Omit<DomainEvent, "id" | "createdAt">): Promise<DomainEvent> {
    const fullEvent: DomainEvent = {
      ...event,
      id: uuidv4(),
      createdAt: new Date(),
    };

    // 型安全なMongoDBドキュメント変換
    const document = MongoDocumentConverter.toDocument(fullEvent);
    await this.eventsCollection.insertOne(document);
    return fullEvent;
  }

  async getEventsByAccountId(accountId: string): Promise<DomainEvent[]> {
    const documents = await this.eventsCollection
      .find({ accountId })
      .sort({ createdAt: 1 })
      .toArray();

    // 型安全なドキュメント変換
    return MongoDocumentConverter.fromDocuments(documents as DomainEventDocument[]);
  }
}
