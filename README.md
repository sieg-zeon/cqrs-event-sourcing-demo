# CQRS + Event Sourcing Demo

CQRS (Command Query Responsibility Segregation) + Event Sourcing パターンを実装したデモアプリケーション

## 📋 概要

このプロジェクトは、銀行口座の入出金管理を例に、CQRS + Event Sourcingパターンを実装しています。DDDの原則に従い、ビジネスロジックをドメイン層に集約し、コマンドとクエリを分離した設計になっています。

## 🏗 アーキテクチャ

### レイヤー構造

- **Domain Layer**: ビジネスロジックとルール
  - AccountAggregate: 残高管理のビジネスルール（残高不足チェック）
  - Events: ドメインイベント定義（Deposit/Withdraw）
  - Repository Interface: 永続化の抽象化
- **Application Layer**: ユースケース、インターフェース定義
  - UseCases: ビジネスプロセスの調整
  - Event Handlers: イベント処理とプロジェクション更新
- **Infrastructure Layer**: 技術的実装
  - EventStore: MongoDB接続管理のみ（connect/close）
  - EventRepository: MongoClientを直接利用したイベント永続化
  - EventBus: Redis Pub/Sub実装
- **Presentation Layer**: APIエンドポイント
  - Command API: コマンド受付とビジネスルール適用
  - Query API: 読み取り専用の高速クエリ

### サービス構成

- **Command API Service** (Port 3010): 入金・出金コマンドを受け付ける
- **Query API Service** (Port 3011): 残高照会を提供（読み取り専用）
- **Projection Service Entry**: EventBusを購読しBalanceProjectionHandlerでRead Modelを更新

### データストア

- **MongoDB**: Event Store（イベント履歴の永続化）
  - 全てのドメインイベントを不変の履歴として保存
  - EventRepositoryがMongoClientを直接利用して操作
- **MySQL**: Read Model（現在の残高状態）
  - 残高の現在状態を高速に照会
  - ProjectionRepositoryが更新を管理
- **Redis**: Pub/Sub（イベントの非同期伝達）
  - イベントをリアルタイムで配信
  - Command側とQuery側の疎結合を実現

## 🚀 セットアップ

### 前提条件

- Node.js (v20以上推奨)
- Docker & Docker Compose
- pnpm (推奨) または npm

### 1. 依存関係のインストール

```bash
pnpm install
# または
npm install
```

### 2. 環境変数の設定

`.env`ファイルを作成（`.env.example`を参考に）

```bash
cp .env.example .env
```

### 3. Dockerコンテナの起動

```bash
pnpm exec vp run docker:up
```

これにより以下のコンテナが起動します：

- MongoDB (Port 27017)
- MySQL (Port 3306)
- Redis (Port 6379)

### 4. サービスの起動

#### 全サービスを一括起動（推奨）

```bash
pnpm exec vp run dev
```

#### 個別に起動する場合

```bash
# Command API (Port 3010)
pnpm exec vp run dev:command

# Query API (Port 3011)
pnpm exec vp run dev:query

# Projection Service
pnpm exec vp run dev:projection
```

## 🧪 テスト

### テストスイート

このプロジェクトは包括的なテストスイートを提供しています：

#### ユニットテスト

ビジネスロジック（Domain、UseCase）のテスト：

```bash
# ユニットテストの実行
pnpm exec vp run test:unit

# 監視モードでユニットテストを実行
pnpm exec vp run test:watch

# カバレッジレポート付きでユニットテストを実行
pnpm exec vp run test:coverage
```

**カバレッジ**: Domain層とApplication層のビジネスロジックは100%のカバレッジを達成

#### E2Eテスト

実際のサービスを起動してシステム全体の動作を検証：

```bash
# E2Eテストの実行（サービス自動起動）
pnpm exec vp run test:e2e
```

#### 全テスト実行

ユニットテストとE2Eテストを順次実行：

```bash
pnpm exec vp run test
```

### 自動テストシナリオ

完全な動作シナリオを自動実行：

```bash
pnpm exec vp run test:scenario
```

### 手動テスト

#### 1. 入金（Deposit）

```bash
curl -X POST http://localhost:3010/deposit \
  -H "Content-Type: application/json" \
  -d '{"account_id": "account-1", "amount": 100}'
```

#### 2. 出金（Withdraw）

```bash
curl -X POST http://localhost:3010/withdraw \
  -H "Content-Type: application/json" \
  -d '{"account_id": "account-1", "amount": 50}'
```

#### 3. 残高照会（Balance Query）

```bash
curl "http://localhost:3011/balance?account_id=account-1"
```

### データベース状態の確認

MongoDB（Event Store）とMySQL（Read Model）の現在の状態を確認：

```bash
pnpm exec vp run db:status
```

このコマンドは以下の情報を表示します：

- **MongoDB**: イベント総数、アカウント数、イベントタイプ別内訳、最新イベント
- **MySQL**: 現在の残高テーブル、統計情報（合計、平均、最小、最大）

## 📊 データフロー

```markdown
1. Command API
   ↓ (コマンド受付)
2. AccountAggregate
   ↓ (ビジネスルール検証)
3. MongoDB (Event Store)
   ↓ (イベント永続化)
4. Redis (Pub/Sub)
   ↓ (イベント配信)
5. EventBus.subscribe()
   ↓ (イベント購読)
6. BalanceProjectionHandler
   ↓ (イベント処理)
7. MySQL (Read Model)
   ↓ (状態更新)
8. Query API
   (残高照会)
```

## 🛠 開発

### プロジェクト構造

```bash
src/
├── domain/              # ドメイン層
│   ├── account-aggregate.ts    # 口座集約（ビジネスルール）
│   ├── base/                   # 基底クラス
│   │   └── aggregate-root.ts   # イベントソーシング基底
│   ├── events.constants.ts     # イベントタイプ定数
│   ├── events.type.ts          # イベント型定義
│   └── repository/             # リポジトリインターフェース
├── application/         # アプリケーション層
│   ├── usecase/               # ユースケース
│   │   ├── deposit-usecase.ts
│   │   ├── withdraw-usecase.ts
│   │   └── get-balance-usecase.ts
│   ├── query-service/         # クエリサービスインターフェース
│   └── event-handlers/        # イベントハンドラー
│       └── balance-projection-handler.ts
├── infrastructure/      # インフラストラクチャ層
│   ├── db/
│   │   ├── event-store.ts     # MongoDB接続管理
│   │   ├── read-model.ts      # MySQL接続管理
│   │   └── mongodb.types.ts   # MongoDB型定義
│   ├── repository/            # リポジトリ実装
│   │   ├── event-repository.ts      # MongoClient直接利用
│   │   └── projection-repository.ts # MySQL更新
│   ├── query-service/         # クエリサービス実装
│   └── event-bus.ts          # Redis Pub/Sub
├── presentation/        # プレゼンテーション層
│   └── api/
│       ├── command-api.ts     # コマンドAPI (Port 3010)
│       ├── query-api.ts        # クエリAPI (Port 3011)
│       └── projection-service-entry.ts # イベント購読
└── shared/              # 共通機能
    ├── di/              # 依存性注入
    │   ├── container.ts        # tsyringeコンテナ
    │   └── tokens.ts          # DIトークン定義
    ├── config/          # 設定管理
    │   └── config.service.ts  # 環境変数管理
    ├── errors/          # カスタムエラー
    │   ├── base-error.ts
    │   ├── domain-error.ts
    │   ├── application-error.ts
    │   └── infrastructure-error.ts
    └── middleware/      # ミドルウェア
        └── error-handler.ts
```

### 主要なスクリプト

```bash
pnpm exec vp run dev             # 全サービス起動
pnpm exec vp run build           # TypeScriptビルド
pnpm exec vp run check           # 整形、lint、型チェック
pnpm exec vp run test            # テスト実行
pnpm exec vp run docker:up       # Docker起動
pnpm exec vp run docker:down     # Docker停止
pnpm exec vp run db:status       # データベース状態確認
pnpm exec vp run db:init         # データベース初期化
pnpm exec vp run db:init:sample  # サンプルデータ付きで初期化
```

## 🏗️ テストアーキテクチャ

### テスト構成

```bash
tests/
├── unit/                     # ユニットテスト
│   ├── domain/              # ドメインモデルのテスト
│   │   └── account-aggregate.test.ts
│   └── application/         # ユースケースのテスト
│       └── usecase/
│           ├── deposit-usecase.test.ts
│           ├── withdraw-usecase.test.ts
│           └── get-balance-usecase.test.ts
├── e2e/                     # E2Eテスト
│   └── cqrs-scenario.test.ts
├── helpers/                 # テストヘルパー
│   └── server-manager.ts   # サービス管理
└── setup.ts                 # テストセットアップ
```

### テスト方針

- **ユニットテスト**: ビジネスロジックに焦点を当て、外部依存はモック化
- **E2Eテスト**: 実際のサービスを起動し、システム全体の動作を検証
- **カバレッジ**: ビジネスロジック（Domain、UseCase）は100%を維持
- **CI/CD**: すべてのテストが成功することを確認してからデプロイ

### テスト実行のタイミング

1. **開発時**: `pnpm exec vp run test:watch`で継続的にフィードバック
2. **コミット前**: `pnpm exec vp run test:unit`で高速に検証
3. **プルリクエスト**: `pnpm exec vp run test`で全テストを実行
4. **デプロイ前**: E2Eテストを含む完全なテストスイートを実行

## 📝 ライセンス

MIT
