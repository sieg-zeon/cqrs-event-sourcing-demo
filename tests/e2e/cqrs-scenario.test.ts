import request from "supertest";
import { beforeEach, describe, expect, it } from "vite-plus/test";
import waitForExpect from "wait-for-expect";

const COMMAND_API = "http://localhost:3010";
const QUERY_API = "http://localhost:3011";

// テスト用のアカウントIDをユニークにする
const getTestAccountId = () =>
  `test-account-${Date.now()}-${Math.random().toString(36).substring(2, 11)}`;

describe("CQRS + Event Sourcing E2E Tests", () => {
  describe("基本的な入出金シナリオ", () => {
    let accountId: string;

    beforeEach(() => {
      accountId = getTestAccountId();
    });

    it("新規アカウントに入金して残高を確認できる", async () => {
      // 1. 100円を入金
      const depositResponse = await request(COMMAND_API)
        .post("/deposit")
        .send({
          account_id: accountId,
          amount: 100,
        })
        .expect(200);

      expect(depositResponse.body).toMatchObject({
        success: true,
        balance: 100,
        event: {
          accountId,
          type: "deposit",
          amount: 100,
        },
      });

      // 2. Projectionが完了するまで待機して残高を確認
      await waitForExpect(
        async () => {
          const balanceResponse = await request(QUERY_API)
            .get(`/balance?account_id=${accountId}`)
            .expect(200);

          expect(balanceResponse.body).toMatchObject({
            account_id: accountId,
            balance: 100,
          });
        },
        5000,
        500,
      );
    });

    it("残高不足の場合、出金が拒否される", async () => {
      // 1. 100円を入金
      await request(COMMAND_API)
        .post("/deposit")
        .send({
          account_id: accountId,
          amount: 100,
        })
        .expect(200);

      // Projectionが完了するまで待機
      await waitForExpect(
        async () => {
          const response = await request(QUERY_API).get(`/balance?account_id=${accountId}`);
          expect(response.body.balance).toBe(100);
        },
        5000,
        500,
      );

      // 2. 200円の出金を試みる（失敗するはず）
      const withdrawResponse = await request(COMMAND_API)
        .post("/withdraw")
        .send({
          account_id: accountId,
          amount: 200,
        })
        .expect(400);

      expect(withdrawResponse.body.error.message).toContain("Insufficient balance");

      // 3. 残高が変わっていないことを確認
      const balanceResponse = await request(QUERY_API)
        .get(`/balance?account_id=${accountId}`)
        .expect(200);

      expect(balanceResponse.body.balance).toBe(100);
    });

    it("複数の入出金操作が正しく処理される", async () => {
      // 1. 初回入金: 100円
      await request(COMMAND_API)
        .post("/deposit")
        .send({
          account_id: accountId,
          amount: 100,
        })
        .expect(200);

      // 2. 追加入金: 50円
      await request(COMMAND_API)
        .post("/deposit")
        .send({
          account_id: accountId,
          amount: 50,
        })
        .expect(200);

      // Projectionが完了するまで待機
      await waitForExpect(
        async () => {
          const response = await request(QUERY_API).get(`/balance?account_id=${accountId}`);
          expect(response.body.balance).toBe(150);
        },
        5000,
        500,
      );

      // 3. 出金: 30円
      await request(COMMAND_API)
        .post("/withdraw")
        .send({
          account_id: accountId,
          amount: 30,
        })
        .expect(200);

      // 4. 最終残高確認: 120円
      await waitForExpect(
        async () => {
          const balanceResponse = await request(QUERY_API)
            .get(`/balance?account_id=${accountId}`)
            .expect(200);

          expect(balanceResponse.body.balance).toBe(120);
        },
        3000,
        100,
      );
    });
  });

  describe("エラーケース", () => {
    it("無効な金額での入金が拒否される", async () => {
      const accountId = getTestAccountId();

      // マイナス金額
      const negativeResponse = await request(COMMAND_API)
        .post("/deposit")
        .send({
          account_id: accountId,
          amount: -100,
        })
        .expect(400);

      expect(negativeResponse.body.error.message).toContain("positive");

      // ゼロ金額
      const zeroResponse = await request(COMMAND_API)
        .post("/deposit")
        .send({
          account_id: accountId,
          amount: 0,
        })
        .expect(400);

      expect(zeroResponse.body.error).toBeDefined();
    });

    it("必須パラメータが不足している場合エラーになる", async () => {
      // account_idなし
      const noAccountResponse = await request(COMMAND_API)
        .post("/deposit")
        .send({
          amount: 100,
        })
        .expect(400);

      expect(noAccountResponse.body.error.message).toContain("required");

      // amountなし
      const noAmountResponse = await request(COMMAND_API)
        .post("/deposit")
        .send({
          account_id: "test-account",
        })
        .expect(400);

      expect(noAmountResponse.body.error.message).toContain("Amount is required");
    });

    it("存在しないアカウントの残高照会は0を返す", async () => {
      const nonExistentAccountId = getTestAccountId();

      const response = await request(QUERY_API)
        .get(`/balance?account_id=${nonExistentAccountId}`)
        .expect(200);

      expect(response.body).toMatchObject({
        account_id: nonExistentAccountId,
        balance: 0,
        message: expect.stringContaining("not found"),
      });
    });
  });

  describe("ヘルスチェック", () => {
    it("Command APIのヘルスチェック", async () => {
      const response = await request(COMMAND_API).get("/health").expect(200);

      expect(response.body).toMatchObject({
        status: "ok",
        service: "command-api",
      });
    });

    it("Query APIのヘルスチェック", async () => {
      const response = await request(QUERY_API).get("/health").expect(200);

      expect(response.body).toMatchObject({
        status: "ok",
        service: "query-api",
      });
    });
  });
});
