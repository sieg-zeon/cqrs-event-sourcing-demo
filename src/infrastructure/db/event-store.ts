import type { Collection, Db } from "mongodb";
import { MongoClient } from "mongodb";
import { v4 as uuidv4 } from "uuid";
import type { DomainEvent } from "../../domain/events.type";
import type { DomainEventDocument, InsertableDomainEvent } from "./mongodb.types";
import { MongoDocumentConverter } from "./mongodb.types";

export class EventStore {
  private client: MongoClient;
  private db!: Db;
  private eventsCollection!: Collection<InsertableDomainEvent>;

  constructor(mongoUri: string) {
    this.client = new MongoClient(mongoUri);
  }

  async connect(): Promise<void> {
    await this.client.connect();
    this.db = this.client.db("event_store");
    this.eventsCollection = this.db.collection<InsertableDomainEvent>("events");

    await this.eventsCollection.createIndex({ accountId: 1, createdAt: 1 });
  }

  async saveEvent(event: Omit<DomainEvent, "id" | "createdAt">): Promise<DomainEvent> {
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

  async close(): Promise<void> {
    await this.client.close();
  }
}
