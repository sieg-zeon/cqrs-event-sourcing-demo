# 要件書: CQRS + Event Sourcing (非同期 Pub/Sub デモ with 集約 + QueryService)

## 1. 目的

- CQRS + Event Sourcing の基本を理解する
- 集約 (Aggregate) を導入し、ドメインルールを担保する
- イベントを MongoDB に保存し、非同期に Projection が走り MySQL に状態を反映する流れを実装する
- CQRS の原則に従い、Command Service と Query Service を分離する

## 2. システム構成

- **Command API Service**
  - `/deposit` 入金イベントを発行
  - `/withdraw` 出金イベントを発行
  - Aggregate に処理を委譲し、イベントを生成して保存
  - MongoDB にイベント保存後、Redis に publish
- **Aggregate (AccountAggregate)**
  - イベントをリプレイして状態を復元
  - コマンドを検証し、新しいイベントを生成
  - 不変条件（例: 残高がマイナスにならない）を担保
- **Event Store (MongoDB)**
  - 集約ごとのイベント履歴を保存
- **Pub/Sub (Redis)**
  - Command API からイベントを publish
  - Projection Service が subscribe
- **Projection Service**
  - Redis からイベントを受信
  - MySQL の Read Model を更新
- **Read Model (MySQL)**
  - 現在の残高を保持
- **Query API Service**
  - `/balance` を提供
  - MySQL (balances) を参照して結果を返す

## 3. 集約の責務

- 口座単位でイベントストリームを管理
- 過去のイベントをリプレイして状態を復元
- 新しいコマンドを受け取りドメインルールを検証
- 問題なければ新しいイベントを発行

## 4. データ設計

### Event Store (MongoDB: events)

```json
{
  "_id": "event-uuid",
  "account_id": "account-1",
  "type": "deposit",
  "amount": 100,
  "created_at": "2025-08-26T12:00:00Z"
}
```

### Read Model (MySQL: balances)

| account_id | balance | updated_at |
| ---------- | ------- | ---------- |
| account-1  | 50      | 2025-08-26 |

## 5. Docker Compose (サービス一覧)

- `mongo:6.0` → Event Store
- `mysql:8.0` → Read Model
- `redis:7.0` → Pub/Sub
- `command-api` → Command API サーバー
- `query-api` → Query API サーバー
- `projection` → Projection Worker

## 6. 想定シナリオ

1. Command API に `/deposit { "account_id": "account-1", "amount": 100 }`
   - Aggregate が検証 → OK
   - MongoDB にイベント保存
   - Redis に publish
   - Projection Service が MySQL を更新 (`balance=100`)
2. Query API に `/balance?account_id=account-1`
   - MySQL の値を返す (`100`)
3. Command API に `/withdraw { "account_id": "account-1", "amount": 200 }`
   - Aggregate が「残高不足」と判定
   - MongoDB に保存されず
   - Query API で残高を確認すると `100` のまま
