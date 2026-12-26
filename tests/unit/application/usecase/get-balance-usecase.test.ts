import "reflect-metadata";

import type mysql from "mysql2/promise";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import type { IBalanceQueryService } from "../../../../src/application/query-service/balance-query-service.interface";
import { GetBalanceUsecase } from "../../../../src/application/usecase/get-balance-usecase";

describe("GetBalanceUsecase", () => {
  let mockConnection: mysql.Connection;
  let mockBalanceQueryService: IBalanceQueryService;
  let getBalanceUsecase: GetBalanceUsecase;

  beforeEach(() => {
    // モックの作成
    mockConnection = {} as mysql.Connection;

    mockBalanceQueryService = {
      getBalance: vi.fn(),
    };

    getBalanceUsecase = new GetBalanceUsecase(mockConnection, mockBalanceQueryService);
  });

  describe("正常系", () => {
    it("残高がある口座の残高を取得できる", async () => {
      // GIVEN: 残高150.5円の口座
      const accountId = "account-1";
      const balance = 150.5;
      vi.mocked(mockBalanceQueryService.getBalance).mockResolvedValue(balance);

      // WHEN: 残高を照会
      const result = await getBalanceUsecase.execute(accountId);

      // THEN: 正しい残高が返される
      expect(result).toEqual({
        account_id: accountId,
        balance: 150.5,
      });

      expect(mockBalanceQueryService.getBalance).toHaveBeenCalledWith(mockConnection, accountId);
    });

    it("残高が0の口座の残高を取得できる", async () => {
      const accountId = "account-1";

      vi.mocked(mockBalanceQueryService.getBalance).mockResolvedValue(0);

      const result = await getBalanceUsecase.execute(accountId);

      expect(result).toEqual({
        account_id: accountId,
        balance: 0,
      });
    });

    it("存在しない口座の場合、残高0とメッセージを返す", async () => {
      const accountId = "non-existent-account";

      vi.mocked(mockBalanceQueryService.getBalance).mockResolvedValue(null);

      const result = await getBalanceUsecase.execute(accountId);

      expect(result).toEqual({
        account_id: accountId,
        balance: 0,
        message: "Account not found. Balance is 0.",
      });

      expect(mockBalanceQueryService.getBalance).toHaveBeenCalledWith(mockConnection, accountId);
    });

    it("大きな金額の残高を正しく取得できる", async () => {
      const accountId = "account-1";
      const largeBalance = 999999999.99;

      vi.mocked(mockBalanceQueryService.getBalance).mockResolvedValue(largeBalance);

      const result = await getBalanceUsecase.execute(accountId);

      expect(result).toEqual({
        account_id: accountId,
        balance: 999999999.99,
      });
    });

    it("小数点以下の精度を保持して残高を取得できる", async () => {
      const accountId = "account-1";
      const preciseBalance = 123.456789;

      vi.mocked(mockBalanceQueryService.getBalance).mockResolvedValue(preciseBalance);

      const result = await getBalanceUsecase.execute(accountId);

      expect(result.balance).toBe(123.456789);
    });
  });

  describe("異常系", () => {
    it("accountIdが空の場合エラーになる", async () => {
      await expect(getBalanceUsecase.execute("")).rejects.toThrow("Account ID is required");

      expect(mockBalanceQueryService.getBalance).not.toHaveBeenCalled();
    });

    it("accountIdがnullの場合エラーになる", async () => {
      // GIVEN: accountIdがnull
      // WHEN & THEN: エラーが発生
      await expect(getBalanceUsecase.execute(null as unknown as string)).rejects.toThrow(
        "Account ID is required",
      );

      expect(mockBalanceQueryService.getBalance).not.toHaveBeenCalled();
    });

    it("accountIdがundefinedの場合エラーになる", async () => {
      // GIVEN: accountIdがundefined
      // WHEN & THEN: エラーが発生
      await expect(getBalanceUsecase.execute(undefined as unknown as string)).rejects.toThrow(
        "Account ID is required",
      );

      expect(mockBalanceQueryService.getBalance).not.toHaveBeenCalled();
    });

    it("QueryServiceがエラーを返した場合、エラーを伝播する", async () => {
      const accountId = "account-1";
      const queryError = new Error("Database connection failed");

      vi.mocked(mockBalanceQueryService.getBalance).mockRejectedValue(queryError);

      await expect(getBalanceUsecase.execute(accountId)).rejects.toThrow(
        "Database connection failed",
      );
    });

    it("QueryServiceがタイムアウトした場合、エラーを伝播する", async () => {
      const accountId = "account-1";
      const timeoutError = new Error("Query timeout");

      vi.mocked(mockBalanceQueryService.getBalance).mockRejectedValue(timeoutError);

      await expect(getBalanceUsecase.execute(accountId)).rejects.toThrow("Query timeout");
    });
  });

  describe("境界値テスト", () => {
    it("undefinedが返された場合も存在しない口座として扱う", async () => {
      // GIVEN: QueryServiceがundefinedを返す
      const accountId = "account-1";
      vi.mocked(mockBalanceQueryService.getBalance).mockResolvedValue(undefined as unknown as null);

      const result = await getBalanceUsecase.execute(accountId);

      expect(result).toEqual({
        account_id: accountId,
        balance: 0,
        message: "Account not found. Balance is 0.",
      });
    });

    it("マイナスの残高も正しく返す（データ不整合の場合）", async () => {
      const accountId = "account-1";
      const negativeBalance = -100; // 通常起こらないが、データ不整合の場合

      vi.mocked(mockBalanceQueryService.getBalance).mockResolvedValue(negativeBalance);

      const result = await getBalanceUsecase.execute(accountId);

      expect(result).toEqual({
        account_id: accountId,
        balance: -100,
      });
    });

    it("特殊文字を含むaccountIdでも正しく処理できる", async () => {
      const accountId = "account-!@#$%^&*()";
      const balance = 100;

      vi.mocked(mockBalanceQueryService.getBalance).mockResolvedValue(balance);

      const result = await getBalanceUsecase.execute(accountId);

      expect(result).toEqual({
        account_id: accountId,
        balance: 100,
      });

      expect(mockBalanceQueryService.getBalance).toHaveBeenCalledWith(mockConnection, accountId);
    });

    it("非常に長いaccountIdでも正しく処理できる", async () => {
      const accountId = "a".repeat(1000);
      const balance = 50;

      vi.mocked(mockBalanceQueryService.getBalance).mockResolvedValue(balance);

      const result = await getBalanceUsecase.execute(accountId);

      expect(result).toEqual({
        account_id: accountId,
        balance: 50,
      });
    });
  });
});
