import type { DomainEvent } from "../../domain/events.type";
import type { EventType } from "../../domain/events.constants";
import { EVENT_TYPE_VALUES } from "../../domain/events.constants";

export class EventValidator {
  /**
   * オブジェクトがDomainEventかどうかを検証
   */
  static isDomainEvent(data: unknown): data is DomainEvent {
    if (!this.isObject(data)) {
      return false;
    }

    return (
      this.hasStringProperty(data, "id") &&
      this.hasStringProperty(data, "accountId") &&
      this.hasEventType(data) &&
      this.hasNumberProperty(data, "amount") &&
      this.hasDateProperty(data, "createdAt")
    );
  }

  /**
   * JSON文字列をパースしてDomainEventに変換
   */
  static parseJsonToDomainEvent(json: string): DomainEvent | null {
    try {
      const parsed = JSON.parse(json);
      // createdAtを文字列からDateオブジェクトに変換
      if (typeof parsed.createdAt === "string") {
        parsed.createdAt = new Date(parsed.createdAt);
      }

      if (this.isDomainEvent(parsed)) {
        return parsed;
      }
      return null;
    } catch {
      return null;
    }
  }

  private static isObject(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null;
  }

  private static hasStringProperty(obj: Record<string, unknown>, prop: string): boolean {
    return typeof obj[prop] === "string";
  }

  private static hasNumberProperty(obj: Record<string, unknown>, prop: string): boolean {
    return typeof obj[prop] === "number";
  }

  private static hasEventType(obj: Record<string, unknown>): boolean {
    return EVENT_TYPE_VALUES.includes(obj.type as EventType);
  }

  private static hasDateProperty(obj: Record<string, unknown>, prop: string): boolean {
    return obj[prop] instanceof Date || typeof obj[prop] === "string";
  }
}
