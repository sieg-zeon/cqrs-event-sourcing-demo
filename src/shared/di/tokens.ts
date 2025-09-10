/**
 * DIコンテナ用のトークン定義
 */

// インフラストラクチャ層のトークン
export const TOKENS = {
  // Database
  EVENT_STORE: Symbol("EventStore"),
  READ_MODEL: Symbol("ReadModel"),

  // Event Bus
  EVENT_BUS: Symbol("EventBus"),

  // Repositories
  EVENT_REPOSITORY: Symbol("EventRepository"),

  // Query Services
  BALANCE_QUERY_SERVICE: Symbol("BalanceQueryService"),

  // Configuration
  CONFIG_SERVICE: Symbol("ConfigService"),

  // MySQL Connection
  MYSQL_CONNECTION: Symbol("MySQLConnection"),
} as const;
