import type { Collection, Db } from "mongodb";
import { MongoClient } from "mongodb";
import { v4 as uuidv4 } from "uuid";
import type { DomainEvent } from "../../domain/events.type";

export class EventStore {
  private client: MongoClient;
  private db!: Db;
  private eventsCollection!: Collection<DomainEvent>;

  constructor(mongoUri: string) {
    this.client = new MongoClient(mongoUri);
  }

  async connect(): Promise<void> {
    await this.client.connect();
    this.db = this.client.db("event_store");
    this.eventsCollection = this.db.collection<DomainEvent>("events");

    await this.eventsCollection.createIndex({ accountId: 1, createdAt: 1 });
  }

  async saveEvent(event: Omit<DomainEvent, "id" | "createdAt">): Promise<DomainEvent> {
    const fullEvent: DomainEvent = {
      ...event,
      id: uuidv4(),
      createdAt: new Date(),
    };

    // MongoDBの型システムとの互換性のため、anyを使用
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await this.eventsCollection.insertOne(fullEvent as any);
    return fullEvent;
  }

  async getEventsByAccountId(accountId: string): Promise<DomainEvent[]> {
    const events = await this.eventsCollection.find({ accountId }).sort({ createdAt: 1 }).toArray();

    // MongoDBのWithIdは既に型定義で処理されているため、直接返す
    return events;
  }

  async close(): Promise<void> {
    await this.client.close();
  }
}
