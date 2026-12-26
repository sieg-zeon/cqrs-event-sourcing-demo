import "reflect-metadata";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { DepositUsecase } from "../../../../src/application/usecase/deposit-usecase";
import type { DomainEvent } from "../../../../src/domain/events.type";
import type { IEventRepository } from "../../../../src/domain/repository/event-repository.interface";
import type { EventBus } from "../../../../src/infrastructure/event-bus";

describe("DepositUsecase", () => {
  let mockEventRepository: IEventRepository;
  let mockEventBus: EventBus;
  let depositUsecase: DepositUsecase;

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

    depositUsecase = new DepositUsecase(mockEventRepository, mockEventBus);
  });

  describe("正常系", () => {
    it("新規アカウントに入金できる", async () => {
      // GIVEN: 新規アカウント（イベント履歴なし）
      const accountId = "account-1";
      const amount = 100;
      vi.mocked(mockEventRepository.getEventsByAccountId).mockResolvedValue([]);
      vi.mocked(mockEventRepository.save).mockResolvedValue({
        id: "event-1",
        accountId,
        type: "deposit",
        amount,
        createdAt: new Date(),
      });

      // WHEN: 100円を入金
      const result = await depositUsecase.execute(accountId, amount);

      // THEN: 入金が成功し、残高が100円になる
      expect(result).toMatchObject({
        success: true,
        balance: 100,
        event: {
          accountId,
          type: "deposit",
          amount,
        },
      });

      expect(mockEventRepository.getEventsByAccountId).toHaveBeenCalledWith(accountId);
      expect(mockEventRepository.save).toHaveBeenCalledWith({
        accountId,
        type: "deposit",
        amount,
      });
      expect(mockEventBus.publish).toHaveBeenCalled();
    });

    it("既存の残高がある口座に入金できる", async () => {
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
        type: "deposit",
        amount: 100,
        createdAt: new Date(),
      });

      const result = await depositUsecase.execute(accountId, 100);

      expect(result).toMatchObject({
        success: true,
        balance: 300, // 200 + 100
        event: {
          accountId,
          type: "deposit",
          amount: 100,
        },
      });
    });

    it("小数点を含む金額で入金できる", async () => {
      const accountId = "account-1";
      const amount = 99.99;

      vi.mocked(mockEventRepository.getEventsByAccountId).mockResolvedValue([]);
      vi.mocked(mockEventRepository.save).mockResolvedValue({
        id: "event-1",
        accountId,
        type: "deposit",
        amount,
        createdAt: new Date(),
      });

      const result = await depositUsecase.execute(accountId, amount);

      expect(result.balance).toBe(99.99);
      expect(result.event).toMatchObject({
        amount: 99.99,
      });
    });
  });

  describe("異常系", () => {
    it("accountIdが空の場合エラーになる", async () => {
      await expect(depositUsecase.execute("", 100)).rejects.toThrow("account_id is required");

      expect(mockEventRepository.getEventsByAccountId).not.toHaveBeenCalled();
      expect(mockEventRepository.save).not.toHaveBeenCalled();
      expect(mockEventBus.publish).not.toHaveBeenCalled();
    });

    it("0円の入金はドメイン層でエラーになる", async () => {
      const accountId = "account-1";

      vi.mocked(mockEventRepository.getEventsByAccountId).mockResolvedValue([]);

      await expect(depositUsecase.execute(accountId, 0)).rejects.toThrow(
        "Deposit amount must be positive",
      );

      expect(mockEventRepository.save).not.toHaveBeenCalled();
      expect(mockEventBus.publish).not.toHaveBeenCalled();
    });

    it("マイナス金額の入金はドメイン層でエラーになる", async () => {
      const accountId = "account-1";

      vi.mocked(mockEventRepository.getEventsByAccountId).mockResolvedValue([]);

      await expect(depositUsecase.execute(accountId, -100)).rejects.toThrow(
        "Deposit amount must be positive",
      );

      expect(mockEventRepository.save).not.toHaveBeenCalled();
      expect(mockEventBus.publish).not.toHaveBeenCalled();
    });

    it("イベント保存が失敗した場合エラーになる", async () => {
      const accountId = "account-1";
      const saveError = new Error("Database connection failed");

      vi.mocked(mockEventRepository.getEventsByAccountId).mockResolvedValue([]);
      vi.mocked(mockEventRepository.save).mockRejectedValue(saveError);

      await expect(depositUsecase.execute(accountId, 100)).rejects.toThrow(
        "Database connection failed",
      );

      expect(mockEventBus.publish).not.toHaveBeenCalled();
    });

    it("イベント発行が失敗した場合エラーになる", async () => {
      const accountId = "account-1";
      const publishError = new Error("Redis connection failed");

      vi.mocked(mockEventRepository.getEventsByAccountId).mockResolvedValue([]);
      vi.mocked(mockEventRepository.save).mockResolvedValue({
        id: "event-1",
        accountId,
        type: "deposit",
        amount: 100,
        createdAt: new Date(),
      });
      vi.mocked(mockEventBus.publish).mockRejectedValue(publishError);

      await expect(depositUsecase.execute(accountId, 100)).rejects.toThrow(
        "Redis connection failed",
      );
    });
  });

  describe("イベント履歴の処理", () => {
    it("複数のイベント履歴から正しく残高を計算する", async () => {
      const accountId = "account-1";
      const existingEvents: DomainEvent[] = [
        {
          id: "event-1",
          accountId,
          type: "deposit",
          amount: 100,
          createdAt: new Date(),
        },
        {
          id: "event-2",
          accountId,
          type: "withdraw",
          amount: 30,
          createdAt: new Date(),
        },
        {
          id: "event-3",
          accountId,
          type: "deposit",
          amount: 50,
          createdAt: new Date(),
        },
      ];

      vi.mocked(mockEventRepository.getEventsByAccountId).mockResolvedValue(existingEvents);
      vi.mocked(mockEventRepository.save).mockResolvedValue({
        id: "event-4",
        accountId,
        type: "deposit",
        amount: 80,
        createdAt: new Date(),
      });

      const result = await depositUsecase.execute(accountId, 80);

      expect(result.balance).toBe(200); // 100 - 30 + 50 + 80
    });
  });
});
