import "reflect-metadata";

import type mysql from "mysql2/promise";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { BalanceProjectionHandler } from "../../../../src/application/event-handlers/balance-projection-handler";
import type { IBalanceQueryService } from "../../../../src/application/query-service/balance-query-service.interface";
import { EVENT_TYPES } from "../../../../src/domain/events.constants";
import type { DomainEvent } from "../../../../src/domain/events.type";
import type { IProjectionRepository } from "../../../../src/domain/repository/projection-repository.interface";

describe("BalanceProjectionHandler", () => {
  let mockRepository: IProjectionRepository;
  let mockQueryService: IBalanceQueryService;
  let mockConnection: mysql.Connection;
  let handler: BalanceProjectionHandler;

  beforeEach(() => {
    // モックの作成
    mockRepository = {
      updateBalance: vi.fn(),
    };

    mockQueryService = {
      getBalance: vi.fn(),
    };

    mockConnection = {} as mysql.Connection;

    // ハンドラーのインスタンス化
    handler = new BalanceProjectionHandler(mockRepository, mockQueryService, mockConnection);
  });

  describe("handleEvent", () => {
    it("入金イベントを正しく処理する", async () => {
      const event: DomainEvent = {
        id: "event-1",
        accountId: "account-1",
        type: EVENT_TYPES.DEPOSIT,
        amount: 100,
        createdAt: new Date(),
      };

      vi.mocked(mockQueryService.getBalance).mockResolvedValue(50);

      await handler.handleEvent(event);

      expect(mockQueryService.getBalance).toHaveBeenCalledWith(mockConnection, "account-1");
      expect(mockRepository.updateBalance).toHaveBeenCalledWith("account-1", 150);
    });

    it("出金イベントを正しく処理する", async () => {
      const event: DomainEvent = {
        id: "event-2",
        accountId: "account-2",
        type: EVENT_TYPES.WITHDRAW,
        amount: 30,
        createdAt: new Date(),
      };

      vi.mocked(mockQueryService.getBalance).mockResolvedValue(100);

      await handler.handleEvent(event);

      expect(mockQueryService.getBalance).toHaveBeenCalledWith(mockConnection, "account-2");
      expect(mockRepository.updateBalance).toHaveBeenCalledWith("account-2", 70);
    });

    it("残高が見つからない場合、初期残高を0として処理する", async () => {
      const event: DomainEvent = {
        id: "event-3",
        accountId: "new-account",
        type: EVENT_TYPES.DEPOSIT,
        amount: 50,
        createdAt: new Date(),
      };

      vi.mocked(mockQueryService.getBalance).mockResolvedValue(null);

      await handler.handleEvent(event);

      expect(mockQueryService.getBalance).toHaveBeenCalledWith(mockConnection, "new-account");
      expect(mockRepository.updateBalance).toHaveBeenCalledWith("new-account", 50);
    });
  });
});
