# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## プロジェクト概要

CQRS + Event Sourcing パターンを実装するデモアプリケーション。集約（Aggregate）を使用してドメインルールを担保し、Command Service と Query Service を分離した設計。

## アーキテクチャ

### サービス構成

1. **Command API Service** - 入金・出金コマンドを受け付け、イベントを発行
2. **Query API Service** - 残高照会を提供（MySQL から読み取り専用）
3. **Projection Service** - Redis からイベントを受信し、MySQL の Read Model を更新
4. **AccountAggregate** - イベントをリプレイして状態を復元、ドメインルール（残高がマイナスにならない）を検証

### データストア

- **MongoDB** - Event Store（イベント履歴の保存）
- **MySQL** - Read Model（現在の残高状態）
- **Redis** - Pub/Sub（イベントの非同期伝達）

### データフロー

1. Command API → Aggregate 検証 → MongoDB 保存 → Redis publish
2. Projection Service が Redis subscribe → MySQL 更新
3. Query API → MySQL から残高を直接取得

## 開発環境セットアップ

### 必要な Docker サービス

```bash
# Docker Compose でサービスを起動
docker-compose up -d mongo mysql redis
```

### サービス実装時の注意点

#### Command API Service

- `/deposit` - 入金イベント処理
- `/withdraw` - 出金イベント処理
- Aggregate に処理を委譲し、ビジネスルールの検証を行う
- MongoDB にイベント保存後、必ず Redis に publish する

#### Query API Service

- `/balance` - 残高照会
- MySQL の balances テーブルを直接参照（書き込みは行わない）

#### Projection Service

- Redis からイベントを subscribe
- イベントタイプに応じて MySQL の balances テーブルを更新
- 冪等性を考慮した実装が必要

## データスキーマ

### MongoDB events コレクション

```json
{
  "_id": "event-uuid",
  "account_id": "account-1",
  "type": "deposit|withdraw",
  "amount": 100,
  "created_at": "2025-08-26T12:00:00Z"
}
```

### MySQL balances テーブル

```sql
CREATE TABLE balances (
  account_id VARCHAR(255) PRIMARY KEY,
  balance DECIMAL(10, 2) NOT NULL DEFAULT 0,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);
```

## コード規約

### フォーマット設定

- Prettier 使用（semi: true, printWidth: 100, trailingComma: "all"）
- エディタの自動フォーマット有効

### TypeScript/JavaScript 実装時

- 非相対パスでのインポートを推奨
- ESLint と自動インポート整理を活用

## 実装の優先順位

1. MongoDB への Event Store 実装
2. AccountAggregate の実装（イベントリプレイとルール検証）
3. Command API の基本エンドポイント
4. Redis Pub/Sub の実装
5. Projection Service の実装
6. MySQL Read Model の実装
7. Query API Service の実装
