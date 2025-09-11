import type { Collection, Db } from "mongodb";
import { MongoClient } from "mongodb";
import type { InsertableDomainEvent } from "./mongodb.types";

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

  getClient(): MongoClient {
    return this.client;
  }

  async close(): Promise<void> {
    await this.client.close();
  }
}
