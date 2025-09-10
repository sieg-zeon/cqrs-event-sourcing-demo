import type { WithId, OptionalId } from "mongodb";
import type { DomainEvent } from "../../domain/events.type";

// MongoDBドキュメントとしてのDomainEvent型
export type DomainEventDocument = WithId<DomainEvent>;

// 挿入時のDomainEvent型（_idは自動生成）
export type InsertableDomainEvent = OptionalId<DomainEvent>;

// MongoDBのドキュメント変換ヘルパー
export class MongoDocumentConverter {
  /**
   * DomainEventをMongoDBドキュメントに変換
   */
  static toDocument(event: DomainEvent): InsertableDomainEvent {
    return event as InsertableDomainEvent;
  }

  /**
   * MongoDBドキュメントをDomainEventに変換
   */
  static fromDocument(doc: DomainEventDocument): DomainEvent {
    // _idフィールドを除外してDomainEventとして返す
    const { _id, ...event } = doc;
    return event as DomainEvent;
  }

  /**
   * 複数のMongoDBドキュメントをDomainEventの配列に変換
   */
  static fromDocuments(docs: DomainEventDocument[]): DomainEvent[] {
    return docs.map((doc) => this.fromDocument(doc));
  }
}
