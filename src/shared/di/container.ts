import "reflect-metadata";

import type mysql from "mysql2/promise";
import { container } from "tsyringe";
import type { IBalanceQueryService } from "../../application/query-service/balance-query-service.interface";
import type { IEventRepository } from "../../domain/repository/event-repository.interface";
import { EventStore } from "../../infrastructure/db/event-store";
import { ReadModel } from "../../infrastructure/db/read-model";
import { EventBus } from "../../infrastructure/event-bus";
import { BalanceQueryService } from "../../infrastructure/query-service/balance-query-service";
import { EventRepository } from "../../infrastructure/repository/event-repository";
import { ConfigService } from "../config/config.service";
import { TOKENS } from "./tokens";

/**
 * DIコンテナの初期化
 */
export async function initializeContainer(): Promise<void> {
  // ConfigService（シングルトン）
  const config = ConfigService.getInstance();
  container.registerInstance(TOKENS.CONFIG_SERVICE, config);

  // EventStore（シングルトン）
  const eventStore = new EventStore(config.getMongoUri());
  await eventStore.connect();
  container.registerInstance(TOKENS.EVENT_STORE, eventStore);

  // EventBus（シングルトン）
  const redisConfig = config.getRedisConfig();
  const eventBus = new EventBus(redisConfig.host, redisConfig.port);
  await eventBus.connect();
  container.registerInstance(TOKENS.EVENT_BUS, eventBus);

  // EventRepository
  container.register<IEventRepository>(TOKENS.EVENT_REPOSITORY, {
    useFactory: () => new EventRepository(container.resolve(TOKENS.EVENT_STORE)),
  });

  // BalanceQueryService
  container.register<IBalanceQueryService>(TOKENS.BALANCE_QUERY_SERVICE, {
    useClass: BalanceQueryService,
  });
}

/**
 * Query API用の追加初期化
 */
export async function initializeQueryContainer(): Promise<mysql.Connection> {
  const config = container.resolve<ConfigService>(TOKENS.CONFIG_SERVICE);
  const mysqlConfig = config.getMysqlConfig();

  // ReadModel（シングルトン）
  const readModel = new ReadModel(
    mysqlConfig.host,
    mysqlConfig.port,
    mysqlConfig.user,
    mysqlConfig.password,
    mysqlConfig.database,
  );
  const connection = await readModel.connect();

  container.registerInstance(TOKENS.READ_MODEL, readModel);
  container.registerInstance(TOKENS.MYSQL_CONNECTION, connection);

  return connection;
}

/**
 * コンテナのクリーンアップ
 */
export async function cleanupContainer(): Promise<void> {
  try {
    const eventStore = container.resolve<EventStore>(TOKENS.EVENT_STORE);
    await eventStore.close();
  } catch {
    // Already closed or not initialized
  }

  try {
    const eventBus = container.resolve<EventBus>(TOKENS.EVENT_BUS);
    await eventBus.close();
  } catch {
    // Already closed or not initialized
  }

  try {
    const readModel = container.resolve<ReadModel>(TOKENS.READ_MODEL);
    await readModel.close();
  } catch {
    // Already closed or not initialized
  }

  container.reset();
}
