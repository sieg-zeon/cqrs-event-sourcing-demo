import type { RedisClientType } from "redis";
import { createClient } from "redis";
import type { DomainEvent } from "../domain/events.type";

export class EventBus {
  private publisher!: RedisClientType;
  private subscriber!: RedisClientType;

  constructor(
    private redisHost: string,
    private redisPort: number,
  ) {}

  async connect(): Promise<void> {
    this.publisher = createClient({
      url: `redis://${this.redisHost}:${this.redisPort}`,
    });

    this.subscriber = createClient({
      url: `redis://${this.redisHost}:${this.redisPort}`,
    });

    await this.publisher.connect();
    await this.subscriber.connect();
  }

  async publish(event: DomainEvent): Promise<void> {
    const channel = `events.${event.type}`;
    const message = JSON.stringify(event);
    await this.publisher.publish(channel, message);
    console.log(`Published event to ${channel}:`, event);
  }

  async subscribe(
    eventType: "deposit" | "withdraw" | "all",
    handler: (event: DomainEvent) => Promise<void>,
  ): Promise<void> {
    const channels =
      eventType === "all" ? ["events.deposit", "events.withdraw"] : [`events.${eventType}`];

    for (const channel of channels) {
      await this.subscriber.subscribe(channel, async (message) => {
        try {
          const parsedData = JSON.parse(message);
          // 型ガードで検証
          if (this.isDomainEvent(parsedData)) {
            console.log(`Received event from ${channel}:`, parsedData);
            await handler(parsedData);
          } else {
            console.error(`Invalid event format from ${channel}:`, parsedData);
          }
        } catch (error) {
          console.error(`Error processing event from ${channel}:`, error);
        }
      });
    }
  }

  private isDomainEvent(data: unknown): data is DomainEvent {
    if (typeof data !== "object" || data === null) {
      return false;
    }

    const event = data as Record<string, unknown>;
    return (
      (typeof event.id === "string" &&
        typeof event.accountId === "string" &&
        (event.type === "deposit" || event.type === "withdraw") &&
        typeof event.amount === "number" &&
        event.createdAt instanceof Date) ||
      typeof event.createdAt === "string"
    );
  }

  async close(): Promise<void> {
    await this.publisher.quit();
    await this.subscriber.quit();
  }
}
