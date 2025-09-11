# CQRS + Event Sourcing 勉強会

## ～イベント駆動アーキテクチャの実装と実践～

---

## 📋 アジェンダ（60分）

1. **イントロダクション** (5分)
2. **なぜCQRS + Event Sourcingなのか** (10分)
3. **コア概念の解説** (15分)
4. **アーキテクチャ設計** (15分)
5. **実装デモ** (10分)
6. **Q&A** (5分)

---

## 1. イントロダクション

### 本日のゴール

今回は、CQRS + Event Sourcingパターンを実際に実装したデモアプリケーションを通じて、以下について一緒に理解を深めていきましょう：

- ✅ CQRS + Event Sourcingの基本概念
- ✅ DDDのAggregateパターンによるビジネスルールの実装
- ✅ イベント駆動アーキテクチャの実践的な構築方法
- ✅ 実装時の課題と解決方法

---

## 2. なぜCQRS + Event Sourcingなのか

### 従来のCRUDアプローチの課題

```sql
-- 従来: 状態を直接更新
UPDATE accounts SET balance = 150 WHERE id = 'account-1';
```

**問題点：**

- 🚫 変更履歴が失われる
- 🚫 「なぜその残高になったのか」が分からない
- 🚫 過去の状態を再現できない
- 🚫 監査ログが別途必要

### Event Sourcingによる解決

```javascript
// Event Sourcingアプローチ: イベントを記録
{
  "id": "event-1",
  "accountId": "account-1",
  "type": "deposit",
  "amount": 100,
  "createdAt": "2025-01-15T10:00:00Z"
}
```

**メリット：**

- ✅ **完全な監査証跡**: すべての変更が記録される
- ✅ **時間旅行**: 任意の時点の状態を再現可能
- ✅ **イベントリプレイ**: バグ修正後に正しい状態を再構築
- ✅ **新しいビューの追加**: 過去のイベントから新しい集計を作成

---

## 3. コア概念の解説

### 3.1 CQRS (Command Query Responsibility Segregation)

```mermaid
graph TD
    CA[Command API] --> DL[Domain Logic]
    QA[Query API] --> RM[Read Model<br/>（MySQL）]
    DL --> ES[Event Store<br/>（MongoDB）]

    style CA fill:#f9f,stroke:#333,stroke-width:2px
    style QA fill:#9ff,stroke:#333,stroke-width:2px
    style DL fill:#ffc,stroke:#333,stroke-width:2px
    style RM fill:#cff,stroke:#333,stroke-width:2px
    style ES fill:#fcf,stroke:#333,stroke-width:2px
```

**Command側の責務:**

- ビジネスロジックの実行
- ドメインルールの検証
- イベントの生成と保存

**Query側の責務:**

- 高速な読み取り処理
- 最適化されたビューの提供
- 複雑なクエリの実行

### 3.2 Event Sourcing

```javascript
// 従来: 状態を保存
{ "accountId": "account-1", "balance": 150 }

// Event Sourcing: イベントの履歴を保存
[
  { "type": "deposit", "amount": 100, "createdAt": "10:00" },
  { "type": "deposit", "amount": 100, "createdAt": "10:30" },
  { "type": "withdraw", "amount": 50, "createdAt": "11:00" }
]
// 結果: 100 + 100 - 50 = 150
```

### 3.3 Aggregate（集約）

```typescript
export class AccountAggregate {
  private balance: number = 0;

  // イベント履歴から状態を復元
  public loadFromHistory(events: DomainEvent[]): void {
    this.balance = 0;
    for (const event of events) {
      this.apply(event);
    }
  }

  // ビジネスルール: 残高不足チェック
  public withdraw(amount: number): WithdrawEvent {
    if (amount <= 0) {
      throw new InvalidAmountError("Withdraw amount must be positive");
    }
    if (this.balance < amount) {
      throw new InsufficientBalanceError(this.balance, amount);
    }
    // イベント生成
    return { type: "withdraw", amount, accountId: this.accountId };
  }
}
```

**Aggregateの役割:**

- ✅ ビジネス不変条件の保護
- ✅ トランザクション境界の定義
- ✅ イベントの生成

---

## 4. アーキテクチャ設計

### 4.1 システム全体図

```mermaid
graph TB
    Client[Client Application]

    Client --> CommandAPI[Command API<br/>Port: 3010]
    Client --> QueryAPI[Query API<br/>Port: 3011]

    CommandAPI --> Domain[Domain Layer<br/>AccountAggregate]
    QueryAPI --> QueryService[Query Service<br/>BalanceQuery]

    Domain --> EventRepo[Event Repository]
    QueryService --> ReadModel[Read Model<br/>MySQL]

    EventRepo --> EventStore[Event Store<br/>MongoDB]
    EventStore --> EventBus[Event Bus<br/>Redis]

    EventBus --> ProjectionEntry[Projection Entry<br/>Background Worker]
    ProjectionEntry --> Handler[Balance Projection Handler<br/>Application Layer]
    Handler --> ReadModel

    style Client fill:#e1f5fe,stroke:#01579b,stroke-width:2px
    style CommandAPI fill:#fff3e0,stroke:#e65100,stroke-width:2px
    style QueryAPI fill:#e8f5e9,stroke:#1b5e20,stroke-width:2px
    style Domain fill:#fce4ec,stroke:#880e4f,stroke-width:2px
    style EventStore fill:#f3e5f5,stroke:#4a148c,stroke-width:2px
    style ReadModel fill:#e0f2f1,stroke:#004d40,stroke-width:2px
    style EventBus fill:#ffebee,stroke:#b71c1c,stroke-width:2px
    style ProjectionEntry fill:#fffde7,stroke:#f57f17,stroke-width:2px
    style Handler fill:#e1f5fe,stroke:#01579b,stroke-width:2px
```

### 4.2 データフロー

#### 入金コマンドの処理フロー

```text
1. POST /deposit { account_id: "acc-1", amount: 100 }
   ↓
2. DepositUsecase
   ↓
3. AccountAggregate.loadFromHistory() // 状態復元
   ↓
4. AccountAggregate.deposit(100) // ルール検証
   ↓
5. EventRepository.save() → MongoDB
   ↓
6. EventBus.publish() → Redis
   ↓
7. EventBus.subscribe() in Projection Entry
   ↓
8. BalanceProjectionHandler.handleEvent()
   ↓
9. MySQL balances table 更新
   ↓
10. GET /balance?account_id=acc-1
   ↓
11. BalanceQueryService → 残高: 100
```

### 4.3 技術スタック選定の理由

| コンポーネント  | 技術          | 選定理由                            |
| --------------- | ------------- | ----------------------------------- |
| **Event Store** | MongoDB       | スキーマレス、Append-only操作に最適 |
| **Read Model**  | MySQL         | 高速クエリ、集計処理、ACID特性      |
| **Message Bus** | Redis Pub/Sub | 低レイテンシ、シンプルなPub/Sub     |

---

## 5. 実装デモ

### 5.1 環境セットアップ

```bash
# Dockerコンテナ起動
docker-compose up -d

# 依存関係インストール
pnpm install

# 全サービス起動
npm run dev
```

### 5.2 デモシナリオ

#### Step 1: 初回入金

```bash
# 100円を入金
curl -X POST http://localhost:3010/deposit \
  -H "Content-Type: application/json" \
  -d '{"account_id": "demo-account", "amount": 100}'
```

```json
{
  "success": true,
  "balance": 100,
  "event": {
    "id": "evt-001",
    "type": "deposit",
    "amount": 100
  }
}
```

**内部処理:**

1. Aggregateが新規アカウントとして処理
2. MongoDBにイベント保存
3. Redisでイベント配信
4. MySQLに残高100を記録

#### Step 2: 残高照会

```bash
# Query APIから残高取得
curl "http://localhost:3011/balance?account_id=demo-account"

# レスポンス
{
  "account_id": "demo-account",
  "balance": 100
}
```

**ポイント:** Query APIはMySQLを直接参照（高速）

#### Step 3: 残高不足での出金（ビジネスルール検証）

```bash
# 150円を出金試行
curl -X POST http://localhost:3010/withdraw \
  -H "Content-Type: application/json" \
  -d '{"account_id": "demo-account", "amount": 150}'

# エラーレスポンス
{
  "error": "Insufficient balance. Current balance: 100, Requested: 150"
}
```

**Aggregateの動作:**

```typescript
// AccountAggregate内部
if (this.balance < amount) {
  throw new InsufficientBalanceError(this.balance, amount);
}
// → イベント保存されない = 状態変更なし
```

#### Step 4: 正常な出金

```bash
# 30円を出金
curl -X POST http://localhost:3010/withdraw \
  -H "Content-Type: application/json" \
  -d '{"account_id": "demo-account", "amount": 30}'

# 残高確認
curl "http://localhost:3011/balance?account_id=demo-account"
# → balance: 70
```

#### Step 5: イベント履歴の確認（MongoDB）

```javascript
// MongoDB内のイベント履歴
db.events.find({ accountId: "demo-account" })[
  // 結果:
  ({ type: "deposit", amount: 100, createdAt: "10:00:00" },
  { type: "withdraw", amount: 30, createdAt: "10:05:00" })
];
// → いつ、何が起きたかが完全に記録されている
```

### 5.3 Projection Serviceの動作

```typescript
// projection-service.ts
async handleEvent(event: DomainEvent) {
  switch (event.type) {
    case "deposit":
      await this.addBalance(event.accountId, event.amount);
      break;
    case "withdraw":
      await this.subtractBalance(event.accountId, event.amount);
      break;
  }
}
```

**非同期処理のメリット:**

- ✅ Command APIの応答が高速
- ✅ Read Modelの更新が分離
- ✅ 障害時の再処理が可能
- ✅ スケーラビリティの向上

**非同期処理のデメリット:**

- ⚠️ 結果整合性（最終的整合性）のラグ
- ⚠️ デバッグやトラブルシューティングが複雑
- ⚠️ トランザクション保証の喪失
- ⚠️ エラー処理の複雑化

---

## 6. 本番環境への適用時の考慮点

### 6.1 スケーラビリティ

- **Command API**: 水平スケール可能（ステートレス）
- **Query API**: リードレプリカで負荷分散
- **Event Store**: MongoDBのシャーディング
- **Projection Service**: 複数インスタンスで並列処理

### 6.2 イベントの順序保証

```typescript
// Redisのチャンネル設計
const channel = `events:${accountId}`;
// → アカウント単位で順序保証
```

### 6.3 結果整合性への対応

- **最終的整合性**: ProjectionのラグはSLAで定義
- **強整合性が必要な場合**: Command APIで直接確認

### 6.4 実装の落とし穴と対策

#### イベントの重複処理（冪等性）

```typescript
// ProjectionHandlerで冪等性を確保
async handleEvent(event: DomainEvent) {
  // イベントIDで重複チェック
  if (await this.isEventProcessed(event.id)) {
    return; // 既に処理済み
  }
  // 処理実行
  await this.processEvent(event);
  await this.markEventAsProcessed(event.id);
}
```

#### イベント順序の保証

- **問題**: 非同期処理でイベント順序が逆転する可能性
- **対策**: アカウント単位でシーケンシャル処理、またはイベントのタイムスタンプ/シーケンス番号で制御

#### スナップショット戦略

**スナップショットとは？**

- イベントが大量になると、毎回全イベントを再生するのは非効率
- ある時点の状態を「スナップショット」として保存
- 復元時は「最新スナップショット + それ以降のイベント」で高速化

```typescript
// 例：1000イベントある場合
// Before: 1000イベントを全て再生 → 遅い
// After: スナップショット(900番目の状態) + 100イベント → 10倍高速
```

**実装方針：**

- **100イベントごと**にスナップショット作成
- 起動時はスナップショット + 差分イベントで高速復元

---

## 7. まとめ

### CQRS + Event Sourcingの利点

✅ **監査性**: 完全な変更履歴
✅ **柔軟性**: 新しいビューを後から追加可能
✅ **スケーラビリティ**: Read/Writeの独立スケール
✅ **ビジネスルール**: Aggregateで確実に保護

### 適用が向いているケース

- 監査要件が厳しいシステム（金融、医療）
- イベント駆動の業務フロー
- 複雑な集計や分析が必要なシステム

### 今回の実装で学んだこと

1. **Aggregateパターン**でビジネスルールを確実に守る
2. **非同期処理**で高パフォーマンスを実現
3. **テスト駆動開発**で品質を担保
4. **責務分離**により保守性の高い設計

---

## Q&A

### よくある質問

**Q1: Event Storeが肥大化しませんか？**
A: スナップショット機能やアーカイブ戦略で対応

**Q2: 結果整合性のラグは問題になりませんか？**
A: ビジネス要件次第。リアルタイム性が必要な部分はCommand側で処理

**Q3: 既存システムからの移行は？**
A: 段階的移行が可能。まずRead Modelを既存DBと同期させる

---

## 参考資料

- 📚 [Martin Fowler - Event Sourcing](https://martinfowler.com/eaaDev/EventSourcing.html)
- 📚 [Greg Young - CQRS Documents](https://cqrs.files.wordpress.com/2010/11/cqrs_documents.pdf)
- 💻 [本プロジェクトのGitHub](https://github.com/sieg-zeon/cqrs-event-sourcing-demo)

---

## デモコード実行用コマンド集

```bash
# 環境準備
docker-compose up -d
npm install
npm run dev

# 手動テスト用curl
# 入金
curl -X POST http://localhost:3010/deposit \
  -H "Content-Type: application/json" \
  -d '{"account_id": "test-1", "amount": 100}'

# 残高照会
curl "http://localhost:3011/balance?account_id=test-1"

# 出金
curl -X POST http://localhost:3010/withdraw \
  -H "Content-Type: application/json" \
  -d '{"account_id": "test-1", "amount": 50}'
```

---

## 議論ポイント

### 実際の適用を考える

#### 1. 私たちのプロジェクトでの活用可能性

- どのようなユースケースで有効だと思いますか？
- 既存システムのどの部分に適用できそうでしょうか？

#### 2. 実装上の懸念点

- パフォーマンス面で気になる点はありますか？
- 運用・保守の観点から見た課題は？

#### 3. チーム開発での導入

- 学習コストとROIのバランスをどう考えますか？
- 段階的な導入方法のアイデアは？

### ディスカッション

#### 皆さんの経験から

- 似たようなパターンを使った経験はありますか？
- イベント駆動で解決したい課題はありますか？
- 監査ログの要件で困ったことは？

### 次のステップ

もしこのパターンに興味を持たれた方は：

1. [GitHubのサンプルコード](https://github.com/sieg-zeon/cqrs-event-sourcing-demo)を実際に動かしてみる
2. 小さなPoCプロジェクトで試してみる
3. チーム内で適用可能性を議論する

---

ご清聴ありがとうございました！
ぜひ皆さんのご意見・ご質問をお聞かせください。
