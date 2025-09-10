import type { DomainEvent } from "../events.type";

/**
 * Event Sourcingにおける集約ルートの基底クラス
 */
export abstract class AggregateRoot<TEvent extends DomainEvent = DomainEvent> {
  protected uncommittedEvents: Array<Omit<TEvent, "id" | "createdAt">> = [];

  /**
   * イベント履歴から状態を再構築
   */
  public loadFromHistory(events: TEvent[]): void {
    events.forEach((event) => this.apply(event));
  }

  /**
   * イベントを適用
   * @param event - 適用するイベント
   */
  protected abstract apply(event: TEvent): void;

  /**
   * 未コミットのイベントを取得
   */
  public getUncommittedEvents(): Array<Omit<TEvent, "id" | "createdAt">> {
    return this.uncommittedEvents;
  }

  /**
   * 未コミットのイベントをクリア
   */
  public markEventsAsCommitted(): void {
    this.uncommittedEvents = [];
  }

  /**
   * 新しいイベントを追加して適用
   */
  protected addEvent(event: Omit<TEvent, "id" | "createdAt">): void {
    this.uncommittedEvents.push(event);

    // 一時的なイベントオブジェクトを作成して適用
    const tempEvent = this.createTempEvent(event);
    this.apply(tempEvent);
  }

  /**
   * 一時的なイベントオブジェクトを作成
   * （id と createdAt はEventStoreで追加されるため、ここでは仮の値を使用）
   */
  protected createTempEvent(event: Omit<TEvent, "id" | "createdAt">): TEvent {
    return {
      ...event,
      id: "",
      createdAt: new Date(),
    } as TEvent;
  }
}
