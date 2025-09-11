/**
 * DIコンテナ用のトークン定義
 */

// インフラストラクチャ層のトークン
export const TOKENS = {
  // Database
  EVENT_STORE: Symbol("EventStore"),
  READ_MODEL: Symbol("ReadModel"),
  MONGO_CLIENT: Symbol("MongoClient"),

  // Event Bus
  EVENT_BUS: Symbol("EventBus"),

  // Repositories
  EVENT_REPOSITORY: Symbol("EventRepository"),
  PROJECTION_REPOSITORY: Symbol("ProjectionRepository"),

  // Query Services
  BALANCE_QUERY_SERVICE: Symbol("BalanceQueryService"),

  // Event Handlers
  BALANCE_PROJECTION_HANDLER: Symbol("BalanceProjectionHandler"),

  // Configuration
  CONFIG_SERVICE: Symbol("ConfigService"),

  // MySQL Connection
  MYSQL_CONNECTION: Symbol("MySQLConnection"),
} as const;
