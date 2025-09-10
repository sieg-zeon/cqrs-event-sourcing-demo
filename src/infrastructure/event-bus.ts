import type { RedisClientType } from "redis";
import { createClient } from "redis";
import type { EventType } from "../domain/events.constants";
import { EVENT_TYPES } from "../domain/events.constants";
import type { DomainEvent } from "../domain/events.type";
import { EventValidator } from "../shared/validators/event-validator";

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
    eventType: EventType | "all",
    handler: (event: DomainEvent) => Promise<void>,
  ): Promise<void> {
    const channels =
      eventType === "all"
        ? [`events.${EVENT_TYPES.DEPOSIT}`, `events.${EVENT_TYPES.WITHDRAW}`]
        : [`events.${eventType}`];

    for (const channel of channels) {
      await this.subscriber.subscribe(channel, async (message) => {
        try {
          const event = EventValidator.parseJsonToDomainEvent(message);
          if (event) {
            console.log(`Received event from ${channel}:`, event);
            await handler(event);
          } else {
            console.error(`Invalid event format from ${channel}:`, message);
          }
        } catch (error) {
          console.error(`Error processing event from ${channel}:`, error);
        }
      });
    }
  }

  async close(): Promise<void> {
    await this.publisher.quit();
    await this.subscriber.quit();
  }
}
