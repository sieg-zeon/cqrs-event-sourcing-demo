# 発表原稿: CQRS + Event Sourcing

## 1. 議題に選んだ理由

- 普段のシステムでは DB に直接 insert/update しているが、今回は **イベント駆動** の設計を試したかった
- CQRS + Event Sourcing を使うと：
  - 状態ではなく「履歴」を保存できる
  - 履歴をリプレイして状態を再現できる
  - 新しいビューを Projection で簡単に追加できる
- さらに **Aggregate** を導入して、ドメインルールを担保
- **Query Service** を分離し、CQRS の原則に従った構成にしてみた

---

## 2. 概念・用語の説明

- **CQRS**
  - Command (書き込み) と Query (読み込み) を分離する設計
- **Event Sourcing**
  - 状態を直接保存せず、イベントの履歴を保存する
- **Aggregate (集約)**
  - ドメインルールを守るための単位
  - 例: 「残高がマイナスにならない」
- **Event Store (MongoDB)**
  - イベント履歴を保存
- **Projection**
  - 履歴をもとに「現在の状態」を作り出す処理
- **Read Model (MySQL)**
  - 現在の残高を高速に問い合わせできるテーブル
- **Pub/Sub (Redis)**
  - イベントを非同期で伝達
- **Query Service**
  - 読み取り専用の API
  - MySQL を直接参照し、Command Service と責務を分離

---

## 3. DB を分ける意味

- **MongoDB (Event Store)**
  - スキーマレスでイベント履歴の保存に適している
  - append-only で運用しやすい
- **MySQL (Read Model)**
  - 集計や高速クエリに強い
  - 状態を問い合わせる用途に最適
- 「履歴」と「状態」を最適な方法で分けて管理できる

---

## 4. アーキテクチャの流れ

1. Command API がコマンドを受け取る
2. Aggregate が状態を復元し、ルールを検証
3. OK なら MongoDB に保存 & Redis に publish
4. Projection Service が Redis 経由でイベントを受信
5. MySQL の balances テーブルを更新
6. Query API が MySQL から残高を返す

---

## 5. デモ手順

### ① 入金イベント

```http
POST /deposit { "account_id": "account-1", "amount": 100 }
```

- Command API → Aggregate が検証
- MongoDB に保存
- Redis に publish
- Projection Service → MySQL に balance=100 を更新

### ② 残高取得

```http
GET /balance?account_id=account-1
```

- Query API → MySQL から `100` を返す

### ③ 出金イベント (残高不足)

```http
POST /withdraw { "account_id": "account-1", "amount": 200 }
```

- Aggregate が NG 判定 → イベント保存なし
- Query API で残高確認すると `100` のまま

### ④ 出金イベント (OK)

```http
POST /withdraw { "account_id": "account-1", "amount": 50 }
```

- MongoDB に保存
- Projection Service が MySQL を更新 → balance=50

### ⑤ 残高取得

```http
GET /balance?account_id=account-1
```

- Query API → `50` を返す

---

## 6. まとめ

- Event Sourcing により「履歴」が残り再現可能
- Projection により柔軟なビューを構築できる
- Aggregate によりドメインルールを担保できる
- Query Service を分離することで **CQRS の原則を満たし、スケールしやすい構成** にできた
