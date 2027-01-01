---
title: ドメイン設計
description: 文書、詳細な変更、変更状態、変更範囲の概念・関係・責務を定義する。
sidebar:
  order: 2
---

## 文書と変更

starlight-diff のドメインの中心は、文書とその変更である。文書（`Document`）は一つの原本ソースファイルに対応し、正規化済みのパスで識別する。詳細な文書変更（`DocumentChange`）は追加・修正・削除を表し、変更種別に応じた本文と変更範囲を持つ。文書変更状態（`DocumentChangeStatus`）は変更済み `Document` の識別情報と変更状態を表し、`Document.path` と `DocumentChange` の変更種別から導出する。独立した変更情報の保持元ではない。

## ドメイン用語

| 用語                                  | 定義                                                                                    |
| ------------------------------------- | --------------------------------------------------------------------------------------- |
| 文書 (`Document`)                     | 一つの原本ソースファイルに対応する論理文書。正規化済みパスと詳細な変更情報を持つ。      |
| 文書変更 (`DocumentChange`)           | 一つの文書に対する追加、修正、削除の詳細な事実。変更種別に応じた本文と変更範囲を持つ。  |
| 文書変更状態 (`DocumentChangeStatus`) | `Document` のパスと詳細変更の種別から導出する読み取りモデル。本文・変更範囲は持たない。 |
| 変更種別 (`ChangeType`)               | `Added`、`Modified`、`Deleted` の名前付き値がそれぞれ表す変更種別。変更なしの値はない。 |
| 変更範囲 (`ChangeRange`)              | 一つの変更箇所について、変更前と変更後の行範囲を対で表す。                              |
| 行範囲 (`LineRange`)                  | 行の開始位置と終了位置。0始まり、終端を含まない半開区間で表す。                         |

## モデル間の関係

```d2 pad=20 title="Document と詳細変更・文書変更状態の関係"
direction: down

document: "Document\n正規化済み path"
change: "DocumentChange\nChangeType による判別可能 union"
range: "ChangeRange\n変更箇所"
lines: "LineRange\n0 始まり半開区間"
status: "DocumentChangeStatus\npath と changeType"
sidebar: "sidebar"

document -> change: "保持（0..1 件）"
change -> range: "modified のみ（1..* 件）"
range -> lines: "before と after（各 1 件）"
document -> status: "path を渡す（変更済みの場合）"
change -> status: "type から changeType を渡す"
status -> sidebar: "利用者の一つ"
```

`DocumentChange` の追加・修正・削除は変更種別ごとのvariantであり、別のドメイン概念や継承階層ではない。`DocumentChangeStatus` は変更済み `Document` からのみ生成し、本文や変更範囲を持たない。

## モデルの責務・情報・振る舞い

| モデル                                                                   | 分類           | 実装方式                      |
| ------------------------------------------------------------------------ | -------------- | ----------------------------- |
| `Document`                                                               | エンティティ   | 状態と振る舞いを持つ `class`  |
| `DocumentChange`                                                         | ドメインモデル | 判別可能な `type` union       |
| `AddedDocumentChange`、`ModifiedDocumentChange`、`DeletedDocumentChange` | unionのvariant | 読み取り専用の `interface`    |
| `DocumentChangeStatus`                                                   | 読み取りモデル | 読み取り専用の `interface`    |
| `ChangeRange`                                                            | 値オブジェクト | 読み取り専用の `interface`    |
| `LineRange`                                                              | 値オブジェクト | 生成規則と操作を持つ `class`  |
| `ChangeType`                                                             | 変更種別       | 名前付き定数とその値の `type` |

### Document

- **分類と実装:** 論理文書を表すエンティティ。`class` として識別情報と詳細な変更状態を管理する。
- **保持する情報:** 読み取り専用の正規化済み `path` と、詳細な `DocumentChange` 0件または1件。
- **振る舞い:** `getDocumentChange()` は唯一の詳細変更を返す。`getChangeType()` は詳細変更から変更種別を導く。`toDocumentChangeStatus()` は変更種別がある場合だけ、`path` と必須の `changeType` を持つ変更状態を返す。
- **多重度:** 一つの `Document` は詳細な `DocumentChange` を0件または1件持つ。この上限は型で表す。

### DocumentChange

- **責務:** 一つの文書に対する詳細な追加・修正・削除を表す。
- **保持する情報:** `type` と、その変更種別に必要な情報。追加は変更後本文を重複して持たない。修正は変更前後の本文と型で保証された一件以上の `ChangeRange` を持つ。削除は変更前本文を持つ。
- **構造:** `AddedDocumentChange`、`ModifiedDocumentChange`、`DeletedDocumentChange` の名前付きinterfaceを `DocumentChange` の判別可能なユニオンとして定義する。各interfaceは独立したvariantであり、基底型や継承関係を持たない。
- **識別:** 文書パスは包含する `Document.path` が担う。`DocumentChange` にパスを重複して持たせない。
- **変更種別:** 各variantの `type` は `ChangeType` の対応する一値に制限する。名前付き値と文字列の対応を `ChangeType` に一元定義し、`DocumentChange` はその値で判別する。

### DocumentChangeStatus

- **責務:** 変更済み文書の識別情報と変更状態を表す読み取りモデル。サイドバーは利用者の一つである。
- **保持する情報:** `path` と必須の `changeType` のみ。本文や変更範囲は持たない。
- **生成条件:** `Document.toDocumentChangeStatus()` が `Document.path` と `getChangeType()` から導出し、変更済み `Document` に限って返す。`changeType` に `null` または `undefined` を許容しない。
- **情報源:** `DocumentChangeStatus` を独立した変更情報の保持元にしない。変更種別は詳細な `DocumentChange` から導出する。

```typescript
export interface DocumentChangeStatus {
	readonly path: string;
	readonly changeType: ChangeType;
}
```

### ChangeRange と LineRange

- **分類と実装:** `ChangeRange` は前後の位置をまとめる読み取り専用interface。`LineRange` は区間固有の不変条件と振る舞いを持つ値オブジェクトclass。
- **保持する情報:** `ChangeRange` は `before` と `after` の二つの `LineRange` を持ち、各 `LineRange` は `start` と `end` を持つ。
- **生成規則:** `LineRange.create(start, end)` は0始まり半開区間を生成する。`LineRange.fromClosed(start, end)` は1始まりの閉区間で終端が始端より前にある場合を拒み、半開区間に変換して `create()` に渡す。無効な区間には `undefined` を返す。
- **振る舞い:** `isEmpty()` は境界だけの区間を判定する。`overlaps()` は空区間と隣接区間を重複とせず、共通する行を持つ区間を重複とする。`contains()` は内側の区間と空境界を包含するかを判定する。
- **不変条件:** 両端点は正確に行を指すための安全な整数で、`0 ≤ start ≤ end` を満たす。端点は読み取り専用とする。`start` と `end` が等しい場合は空区間で、挿入・削除の境界を表せる。

## ドメインルールと不変条件

1. `Document.path` は正規化済みのプロジェクトルート相対ソースファイルパスであり、独立したDocument IDは設けない。Starlight route ID、URL、frontmatterのcustom slugはドメイン上の識別子ではない。
2. 一つの `Document` が保持する詳細な変更情報は0件または1件。変更なしは詳細変更の不在で表す。
3. 修正の `DocumentChange` は `ChangeRange` を1件以上持つ。
4. `DocumentChangeStatus` は変更済み `Document` からのみ生成し、変更種別を重複保持しない。
5. 多言語の原本はそれぞれ異なるパスを持つ `Document` である。表示ページとの原本対応、locale、custom slug、削除ページURLの解決は各連携機能が扱う。
6. ドメインモデルはGit、Astro/Starlight、Markdown/HTMLの型や操作に依存しない。
7. 読み取り専用と非公開の制約はTypeScriptの型契約で表す。

## Feature とドメインモデルの関係

`domain/document/api/index.ts` が本書に定義するモデルと振る舞いを公開する。モジュールの分類と直接依存の許可先は[全体アーキテクチャ](../architecture/#モジュール間の依存)を参照する。

| 利用側          | ドメインモデルの使い方                                                                           |
| --------------- | ------------------------------------------------------------------------------------------------ |
| `comparison`    | 変更済み `Document` を構築し、Documentの変換操作で `DocumentChangeStatus` 一覧を導出する。       |
| `body-diff`     | `Document.getDocumentChange()` で得た追加・修正の詳細情報と `LineRange` を本文差分の描画に使う。 |
| `deleted-pages` | `Document.getDocumentChange()` で得た削除詳細の変更前本文から削除ページを復元する。              |
| `sidebar`       | Astro統合が用意した `DocumentChangeStatus` を読み、対応するルートに変更状態を表示する。          |

Featureの依存方向、Gitからの変更検出、パス索引、route・locale・slugの接続は[全体アーキテクチャ](../architecture/)、[Git比較](../git-comparison/)、[本文差分](../line-diff-display/)、[サイドバーと削除ページ](../sidebar-diff-display/)を参照する。

## シリアライズと公開境界

Astro統合層のvirtual moduleが保持する内部JSONでは、各文書を `path` と詳細な `documentChanges`（0件または1件）で表す。比較結果の `documentChangeStatuses` は `path` と必須の `changeType` のみを持つ。生成・復元の型と処理はAstro統合層の技術境界に置く。virtual module ID、開発時・ビルド時のライフサイクル、Reader共有契約、npm利用者向け公開APIは維持する。

文書変更状態の生成は詳細変更の保持・復元と分離する。削除本文のMarkdown解析は削除ページ生成時まで遅延し、状態生成時やサイドバー処理では行わない。

## 関連設計

- [ADR-0001: Documentを中心としたドメインモデル](../adr/0001-document-domain-model/)
- [全体アーキテクチャ](../architecture/)
- [Git比較と変更データ](../git-comparison/)
- [本文差分の生成と描画](../line-diff-display/)
- [サイドバーと削除ページ](../sidebar-diff-display/)
