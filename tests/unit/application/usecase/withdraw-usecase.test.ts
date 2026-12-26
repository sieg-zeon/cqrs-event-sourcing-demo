import "reflect-metadata";

import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { WithdrawUsecase } from "../../../../src/application/usecase/withdraw-usecase";
import type { DomainEvent } from "../../../../src/domain/events.type";
import type { IEventRepository } from "../../../../src/domain/repository/event-repository.interface";
import type { EventBus } from "../../../../src/infrastructure/event-bus";

describe("WithdrawUsecase", () => {
  let mockEventRepository: IEventRepository;
  let mockEventBus: EventBus;
  let withdrawUsecase: WithdrawUsecase;

  beforeEach(() => {
    // モックの作成
    mockEventRepository = {
      save: vi.fn(),
      getEventsByAccountId: vi.fn(),
    };

    mockEventBus = {
      connect: vi.fn(),
      publish: vi.fn(),
      subscribe: vi.fn(),
      close: vi.fn(),
    } as unknown as EventBus;

    withdrawUsecase = new WithdrawUsecase(mockEventRepository, mockEventBus);
  });

  describe("正常系", () => {
    it("残高がある口座から出金できる", async () => {
      // GIVEN: 残高200円の口座
      const accountId = "account-1";
      const existingEvents: DomainEvent[] = [
        {
          id: "event-1",
          accountId,
          type: "deposit",
          amount: 200,
          createdAt: new Date(),
        },
      ];
      vi.mocked(mockEventRepository.getEventsByAccountId).mockResolvedValue(existingEvents);
      vi.mocked(mockEventRepository.save).mockResolvedValue({
        id: "event-2",
        accountId,
        type: "withdraw",
        amount: 100,
        createdAt: new Date(),
      });

      // WHEN: 100円を出金
      const result = await withdrawUsecase.execute(accountId, 100);

      // THEN: 出金が成功し、残高が100円になる
      expect(result).toMatchObject({
        success: true,
        balance: 100, // 200 - 100
        event: {
          accountId,
          type: "withdraw",
          amount: 100,
        },
      });

      expect(mockEventRepository.getEventsByAccountId).toHaveBeenCalledWith(accountId);
      expect(mockEventRepository.save).toHaveBeenCalledWith({
        accountId,
        type: "withdraw",
        amount: 100,
      });
      expect(mockEventBus.publish).toHaveBeenCalled();
    });

    it("残高と同額の出金ができる", async () => {
      const accountId = "account-1";
      const existingEvents: DomainEvent[] = [
        {
          id: "event-1",
          accountId,
          type: "deposit",
          amount: 100,
          createdAt: new Date(),
        },
      ];

      vi.mocked(mockEventRepository.getEventsByAccountId).mockResolvedValue(existingEvents);
      vi.mocked(mockEventRepository.save).mockResolvedValue({
        id: "event-2",
        accountId,
        type: "withdraw",
        amount: 100,
        createdAt: new Date(),
      });

      const result = await withdrawUsecase.execute(accountId, 100);

      expect(result).toMatchObject({
        success: true,
        balance: 0,
        event: {
          accountId,
          type: "withdraw",
          amount: 100,
        },
      });
    });

    it("複数のイベント履歴がある口座から出金できる", async () => {
      const accountId = "account-1";
      const existingEvents: DomainEvent[] = [
        {
          id: "event-1",
          accountId,
          type: "deposit",
          amount: 300,
          createdAt: new Date(),
        },
        {
          id: "event-2",
          accountId,
          type: "withdraw",
          amount: 50,
          createdAt: new Date(),
        },
        {
          id: "event-3",
          accountId,
          type: "deposit",
          amount: 100,
          createdAt: new Date(),
        },
      ];

      vi.mocked(mockEventRepository.getEventsByAccountId).mockResolvedValue(existingEvents);
      vi.mocked(mockEventRepository.save).mockResolvedValue({
        id: "event-4",
        accountId,
        type: "withdraw",
        amount: 150,
        createdAt: new Date(),
      });

      const result = await withdrawUsecase.execute(accountId, 150);

      expect(result.balance).toBe(200); // 300 - 50 + 100 - 150
    });

    it("小数点を含む金額で出金できる", async () => {
      const accountId = "account-1";
      const existingEvents: DomainEvent[] = [
        {
          id: "event-1",
          accountId,
          type: "deposit",
          amount: 100.5,
          createdAt: new Date(),
        },
      ];

      vi.mocked(mockEventRepository.getEventsByAccountId).mockResolvedValue(existingEvents);
      vi.mocked(mockEventRepository.save).mockResolvedValue({
        id: "event-2",
        accountId,
        type: "withdraw",
        amount: 50.25,
        createdAt: new Date(),
      });

      const result = await withdrawUsecase.execute(accountId, 50.25);

      expect(result.balance).toBe(50.25);
      expect(result.event).toMatchObject({
        amount: 50.25,
      });
    });
  });

  describe("異常系", () => {
    it("accountIdが空の場合エラーになる", async () => {
      await expect(withdrawUsecase.execute("", 100)).rejects.toThrow("account_id is required");

      expect(mockEventRepository.getEventsByAccountId).not.toHaveBeenCalled();
      expect(mockEventRepository.save).not.toHaveBeenCalled();
      expect(mockEventBus.publish).not.toHaveBeenCalled();
    });

    it("残高不足の場合エラーになる", async () => {
      const accountId = "account-1";
      const existingEvents: DomainEvent[] = [
        {
          id: "event-1",
          accountId,
          type: "deposit",
          amount: 100,
          createdAt: new Date(),
        },
      ];

      vi.mocked(mockEventRepository.getEventsByAccountId).mockResolvedValue(existingEvents);

      await expect(withdrawUsecase.execute(accountId, 150)).rejects.toThrow(
        "Insufficient balance. Current balance: 100, Requested: 150",
      );

      expect(mockEventRepository.save).not.toHaveBeenCalled();
      expect(mockEventBus.publish).not.toHaveBeenCalled();
    });

    it("残高0からの出金はエラーになる", async () => {
      const accountId = "account-1";

      vi.mocked(mockEventRepository.getEventsByAccountId).mockResolvedValue([]);

      await expect(withdrawUsecase.execute(accountId, 50)).rejects.toThrow(
        "Insufficient balance. Current balance: 0, Requested: 50",
      );

      expect(mockEventRepository.save).not.toHaveBeenCalled();
      expect(mockEventBus.publish).not.toHaveBeenCalled();
    });

    it("0円の出金はドメイン層でエラーになる", async () => {
      const accountId = "account-1";
      const existingEvents: DomainEvent[] = [
        {
          id: "event-1",
          accountId,
          type: "deposit",
          amount: 100,
          createdAt: new Date(),
        },
      ];

      vi.mocked(mockEventRepository.getEventsByAccountId).mockResolvedValue(existingEvents);

      await expect(withdrawUsecase.execute(accountId, 0)).rejects.toThrow(
        "Withdraw amount must be positive",
      );

      expect(mockEventRepository.save).not.toHaveBeenCalled();
      expect(mockEventBus.publish).not.toHaveBeenCalled();
    });

    it("マイナス金額の出金はドメイン層でエラーになる", async () => {
      const accountId = "account-1";
      const existingEvents: DomainEvent[] = [
        {
          id: "event-1",
          accountId,
          type: "deposit",
          amount: 100,
          createdAt: new Date(),
        },
      ];

      vi.mocked(mockEventRepository.getEventsByAccountId).mockResolvedValue(existingEvents);

      await expect(withdrawUsecase.execute(accountId, -50)).rejects.toThrow(
        "Withdraw amount must be positive",
      );

      expect(mockEventRepository.save).not.toHaveBeenCalled();
      expect(mockEventBus.publish).not.toHaveBeenCalled();
    });

    it("イベント保存が失敗した場合エラーになる", async () => {
      const accountId = "account-1";
      const saveError = new Error("Database connection failed");
      const existingEvents: DomainEvent[] = [
        {
          id: "event-1",
          accountId,
          type: "deposit",
          amount: 200,
          createdAt: new Date(),
        },
      ];

      vi.mocked(mockEventRepository.getEventsByAccountId).mockResolvedValue(existingEvents);
      vi.mocked(mockEventRepository.save).mockRejectedValue(saveError);

      await expect(withdrawUsecase.execute(accountId, 100)).rejects.toThrow(
        "Database connection failed",
      );

      expect(mockEventBus.publish).not.toHaveBeenCalled();
    });

    it("イベント発行が失敗した場合エラーになる", async () => {
      const accountId = "account-1";
      const publishError = new Error("Redis connection failed");
      const existingEvents: DomainEvent[] = [
        {
          id: "event-1",
          accountId,
          type: "deposit",
          amount: 200,
          createdAt: new Date(),
        },
      ];

      vi.mocked(mockEventRepository.getEventsByAccountId).mockResolvedValue(existingEvents);
      vi.mocked(mockEventRepository.save).mockResolvedValue({
        id: "event-2",
        accountId,
        type: "withdraw",
        amount: 100,
        createdAt: new Date(),
      });
      vi.mocked(mockEventBus.publish).mockRejectedValue(publishError);

      await expect(withdrawUsecase.execute(accountId, 100)).rejects.toThrow(
        "Redis connection failed",
      );
    });
  });

  describe("境界値テスト", () => {
    it("非常に小さい金額（0.01円）で出金できる", async () => {
      const accountId = "account-1";
      const existingEvents: DomainEvent[] = [
        {
          id: "event-1",
          accountId,
          type: "deposit",
          amount: 1,
          createdAt: new Date(),
        },
      ];

      vi.mocked(mockEventRepository.getEventsByAccountId).mockResolvedValue(existingEvents);
      vi.mocked(mockEventRepository.save).mockResolvedValue({
        id: "event-2",
        accountId,
        type: "withdraw",
        amount: 0.01,
        createdAt: new Date(),
      });

      const result = await withdrawUsecase.execute(accountId, 0.01);

      expect(result.balance).toBeCloseTo(0.99);
    });
  });
});
