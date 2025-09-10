/**
 * イベントタイプの定数定義
 */
export const EVENT_TYPES = {
  DEPOSIT: "deposit",
  WITHDRAW: "withdraw",
} as const;

/**
 * イベントタイプの型定義
 */
export type EventType = (typeof EVENT_TYPES)[keyof typeof EVENT_TYPES];

/**
 * イベントタイプの配列（バリデーション等で使用）
 */
export const EVENT_TYPE_VALUES = Object.values(EVENT_TYPES);
