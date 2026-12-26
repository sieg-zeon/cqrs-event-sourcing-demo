import { describe, expect, it } from "vite-plus/test";
import { AccountAggregate } from "../../../src/domain/account-aggregate";
import type { DomainEvent } from "../../../src/domain/events.type";

describe("AccountAggregate", () => {
  describe("初期状態", () => {
    it("初期残高は0である", () => {
      // GIVEN: 新しいAccountAggregateを作成
      const aggregate = new AccountAggregate("account-1");

      // WHEN: 残高を取得
      const balance = aggregate.getBalance();

      // THEN: 残高は0
      expect(balance).toBe(0);
    });

    it("アカウントIDを取得できる", () => {
      // GIVEN: account-1というIDでAccountAggregateを作成
      const aggregate = new AccountAggregate("account-1");

      // WHEN: アカウントIDを取得
      const accountId = aggregate.getAccountId();

      // THEN: アカウントIDはaccount-1
      expect(accountId).toBe("account-1");
    });
  });

  describe("入金（deposit）", () => {
    it("正常な金額で入金できる", () => {
      // GIVEN: 残高0の口座
      const aggregate = new AccountAggregate("account-1");

      // WHEN: 100円を入金
      const event = aggregate.deposit(100);

      // THEN: イベントが正しく生成され、残高が100円になる
      expect(event).toMatchObject({
        accountId: "account-1",
        type: "deposit",
        amount: 100,
      });
      expect(aggregate.getBalance()).toBe(100);
    });

    it("複数回入金できる", () => {
      // GIVEN: 残高0の口座
      const aggregate = new AccountAggregate("account-1");

      // WHEN: 100円と50円を連続で入金
      aggregate.deposit(100);
      aggregate.deposit(50);

      // THEN: 残高は150円になる
      expect(aggregate.getBalance()).toBe(150);
    });

    it("0円以下の入金はエラーになる", () => {
      // GIVEN: 残高0の口座
      const aggregate = new AccountAggregate("account-1");

      // WHEN & THEN: 0円または負の金額での入金はエラー
      expect(() => aggregate.deposit(0)).toThrow("Deposit amount must be positive");
      expect(() => aggregate.deposit(-100)).toThrow("Deposit amount must be positive");
    });

    it("amountがundefinedまたはnullの場合エラーになる", () => {
      // GIVEN: 残高0の口座
      const aggregate = new AccountAggregate("account-1");

      // WHEN & THEN: undefinedまたはnullでの入金はエラー
      expect(() => aggregate.deposit(undefined as unknown as number)).toThrow("Amount is required");
      expect(() => aggregate.deposit(null as unknown as number)).toThrow("Amount is required");
    });
  });

  describe("出金（withdraw）", () => {
    it("残高がある場合、正常に出金できる", () => {
      // GIVEN: 100円の残高がある口座
      const aggregate = new AccountAggregate("account-1");
      aggregate.deposit(100);

      // WHEN: 50円を出金
      const event = aggregate.withdraw(50);

      // THEN: イベントが正しく生成され、残高が50円になる
      expect(event).toMatchObject({
        accountId: "account-1",
        type: "withdraw",
        amount: 50,
      });
      expect(aggregate.getBalance()).toBe(50);
    });

    it("残高と同額の出金ができる", () => {
      // GIVEN: 100円の残高がある口座
      const aggregate = new AccountAggregate("account-1");
      aggregate.deposit(100);

      // WHEN: 100円全額を出金
      aggregate.withdraw(100);

      // THEN: 残高は0円になる
      expect(aggregate.getBalance()).toBe(0);
    });

    it("残高不足の場合はエラーになる", () => {
      // GIVEN: 100円の残高がある口座
      const aggregate = new AccountAggregate("account-1");
      aggregate.deposit(100);

      // WHEN & THEN: 150円の出金はエラー
      expect(() => aggregate.withdraw(150)).toThrow(
        "Insufficient balance. Current balance: 100, Requested: 150",
      );
    });

    it("0円以下の出金はエラーになる", () => {
      // GIVEN: 100円の残高がある口座
      const aggregate = new AccountAggregate("account-1");
      aggregate.deposit(100);

      // WHEN & THEN: 0円または負の金額での出金はエラー
      expect(() => aggregate.withdraw(0)).toThrow("Withdraw amount must be positive");
      expect(() => aggregate.withdraw(-50)).toThrow("Withdraw amount must be positive");
    });

    it("残高0からの出金はエラーになる", () => {
      // GIVEN: 残高0の口座
      const aggregate = new AccountAggregate("account-1");

      // WHEN & THEN: 50円の出金はエラー
      expect(() => aggregate.withdraw(50)).toThrow(
        "Insufficient balance. Current balance: 0, Requested: 50",
      );
    });

    it("amountがundefinedまたはnullの場合エラーになる", () => {
      // GIVEN: 100円の残高がある口座
      const aggregate = new AccountAggregate("account-1");
      aggregate.deposit(100);

      // WHEN & THEN: undefinedまたはnullでの出金はエラー
      expect(() => aggregate.withdraw(undefined as unknown as number)).toThrow(
        "Amount is required",
      );
      expect(() => aggregate.withdraw(null as unknown as number)).toThrow("Amount is required");
    });
  });

  describe("イベント履歴からの復元（loadFromHistory）", () => {
    it("イベント履歴から正しく状態を復元できる", () => {
      // GIVEN: 入金100円、出金30円、入金50円のイベント履歴
      const events: DomainEvent[] = [
        {
          id: "1",
          accountId: "account-1",
          type: "deposit",
          amount: 100,
          createdAt: new Date(),
        },
        {
          id: "2",
          accountId: "account-1",
          type: "withdraw",
          amount: 30,
          createdAt: new Date(),
        },
        {
          id: "3",
          accountId: "account-1",
          type: "deposit",
          amount: 50,
          createdAt: new Date(),
        },
      ];

      // WHEN: イベント履歴から状態を復元
      const aggregate = new AccountAggregate("account-1");
      aggregate.loadFromHistory(events);

      // THEN: 残高は120円（100 - 30 + 50）
      expect(aggregate.getBalance()).toBe(120);
    });

    it("空のイベント履歴から復元した場合、残高は0", () => {
      // GIVEN: 空のイベント履歴
      const events: DomainEvent[] = [];

      // WHEN: 空のイベント履歴から状態を復元
      const aggregate = new AccountAggregate("account-1");
      aggregate.loadFromHistory(events);

      // THEN: 残高は0円
      expect(aggregate.getBalance()).toBe(0);
    });

    it("履歴をロードすると既存の状態はリセットされる", () => {
      // GIVEN: 500円の残高がある口座と、100円入金のイベント履歴
      const aggregate = new AccountAggregate("account-1");
      aggregate.deposit(500);
      const events: DomainEvent[] = [
        {
          id: "1",
          accountId: "account-1",
          type: "deposit",
          amount: 100,
          createdAt: new Date(),
        },
      ];

      // WHEN: イベント履歴から状態を復元
      aggregate.loadFromHistory(events);

      // THEN: 残高は100円（500円はリセットされる）
      expect(aggregate.getBalance()).toBe(100);
    });
  });

  describe("複雑なシナリオ", () => {
    it("入金と出金を組み合わせた一連の操作が正しく処理される", () => {
      // GIVEN: 新規口座
      const aggregate = new AccountAggregate("account-1");

      // WHEN: 入金100円 → 出金30円 → 入金50円 → 出金20円
      aggregate.deposit(100);
      expect(aggregate.getBalance()).toBe(100);

      aggregate.withdraw(30);
      expect(aggregate.getBalance()).toBe(70);

      aggregate.deposit(50);
      expect(aggregate.getBalance()).toBe(120);

      aggregate.withdraw(20);

      // THEN: 最終残高は100円
      expect(aggregate.getBalance()).toBe(100);
    });

    it("イベント履歴から復元後も新しい操作が可能", () => {
      // GIVEN: 200円入金のイベント履歴
      const events: DomainEvent[] = [
        {
          id: "1",
          accountId: "account-1",
          type: "deposit",
          amount: 200,
          createdAt: new Date(),
        },
      ];

      // WHEN: 履歴から復元後、入金100円と出金50円を実行
      const aggregate = new AccountAggregate("account-1");
      aggregate.loadFromHistory(events);
      expect(aggregate.getBalance()).toBe(200);

      aggregate.deposit(100);
      expect(aggregate.getBalance()).toBe(300);

      aggregate.withdraw(50);

      // THEN: 最終残高は250円
      expect(aggregate.getBalance()).toBe(250);
    });
  });
});
