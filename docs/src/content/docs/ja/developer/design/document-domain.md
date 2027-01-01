---
title: ドキュメントドメイン設計
description: 文書、ソース変更、変更範囲とサイドバー向け読み取りモデルの概念・関係・責務を定義する。
sidebar:
  order: 2
---

## ドメインの概要

starlight-diff のドメインは、ドキュメントサイトを構成する論理文書と、その原本ソースに起きた変更を扱う。`Document` は一つの原本ソースファイルに対応し、識別パスとその変更を表す。`DocumentChange` は、サイドバーが変更状態を読むために `Document` から導く軽量な読み取りモデルである。

## ドメイン用語

| 用語                        | 定義                                                                                             |
| --------------------------- | ------------------------------------------------------------------------------------------------ |
| 文書 (`Document`)           | 一つの原本ソースファイルに対応する論理文書。文書を識別するパスと、そのソースに対する変更を持つ。 |
| ソース変更 (`SourceChange`) | 一つの原本ソースに対する追加、修正、削除の事実。変更種別に応じた本文と変更範囲を持つ。           |
| 変更種別 (`ChangeType`)     | `Added`、`Modified`、`Deleted` の名前付き値がそれぞれ表す変更種別。変更なしの値はない。          |
| 変更範囲 (`ChangeRange`)    | 一つの変更箇所について、変更前と変更後の行範囲を対で表す。                                       |
| 行範囲 (`LineRange`)        | 行の開始位置と終了位置。0始まり、終端を含まない半開区間で表す。                                  |
| 文書変更 (`DocumentChange`) | 変更のある文書のパスと変更種別だけを持つ、サイドバー向けの読み取りモデル。                       |

## モデル間の関係

```text
Document
  path: 文書を識別するパス
  sourceChanges: SourceChange 0..1
  getSourceChange(): SourceChange | undefined
  getChangeType(): 変更なしなら未定義、変更があればその種別
  toDocumentChange(): 変更なしなら未定義、変更があれば読み取りモデル
       |
       +-- contains 0..1 --> SourceChange
                              type: added | modified | deleted
                              added: 追加の事実。本文は持たない
                              modified: 変更前後の本文と ChangeRange 1..*
                              deleted: 変更前の本文

SourceChange(modified) -- 1..* --> ChangeRange
                                   before: LineRange 1
                                   after:  LineRange 1

Document(変更あり) -- derives 1 --> DocumentChange
Document(変更なし) -- derives 0 --> DocumentChange
                                      path
                                      changeType: ChangeType
```

図はドメイン上の概念と多重度を表す。`SourceChange` の変更種別ごとの状態は一つの概念の条件であり、別のドメイン概念や継承階層を表すものではない。

## モデルの責務・情報・振る舞い

| モデル           | 分類           | 実装方式                      |
| ---------------- | -------------- | ----------------------------- |
| `Document`       | エンティティ   | 状態と振る舞いを持つ `class`  |
| `LineRange`      | 値オブジェクト | 生成規則と操作を持つ `class`  |
| `ChangeRange`    | 値オブジェクト | 読み取り専用の `interface`    |
| `SourceChange`   | ドメインモデル | 判別可能な `type` union       |
| `ChangeType`     | 変更種別       | 名前付き定数とその値の `type` |
| `DocumentChange` | 読み取りモデル | 読み取り専用の `interface`    |

### Document

- **分類と実装:** 論理文書を表すエンティティ。`class` として識別情報と変更状態を管理する。
- **保持する情報:** 読み取り専用の `path` と、外部から直接参照できないSourceChange 0件または1件。
- **振る舞い:** `getSourceChange()` は唯一の変更を返す。`getChangeType()` はそれから変更種別を導く。`toDocumentChange()` は `getChangeType()` が定義される場合だけ、`path` と `changeType` を持つ読み取りモデルを返す。
- **多重度:** 一つの `Document` は `SourceChange` を0件または1件持つ。この上限は型で表す。

### SourceChange

- **責務:** 一つのソースファイルに対する変更事実を表す。
- **保持する情報:** `type` と、その変更種別に必要な情報。`added` は変更後本文を重複して持たない。`modified` は変更前後の本文と型で保証された一件以上の `ChangeRange` を持つ。`deleted` は変更前本文を持つ。
- **構造:** `AddedSourceChange`、`ModifiedSourceChange`、`DeletedSourceChange` の名前付きinterfaceを `SourceChange` の判別可能なユニオンとして定義する。各interfaceは独立したvariantであり、基底型や継承関係を持たない。
- **識別:** ソースパスは包含する `Document.path` が担う。`SourceChange` に別のソースパスを持たせない。
- **変更種別:** 各variantの `type` は `ChangeType` の対応する一値に制限する。名前付き値と文字列の対応を `ChangeType` に一元定義し、`SourceChange` はその値で判別する。

### ChangeRange と LineRange

- **分類と実装:** `ChangeRange` は前後の位置をまとめる読み取り専用interface。`LineRange` は区間固有の不変条件と振る舞いを持つ値オブジェクトclass。
- **保持する情報:** `ChangeRange` は `before` と `after` の二つの `LineRange` を持ち、各 `LineRange` は `start` と `end` を持つ。
- **生成規則:** `LineRange.create(start, end)` は0始まり半開区間を生成する。`LineRange.fromClosed(start, end)` は1始まりの閉区間で終端が始端より前にある場合を拒み、半開区間に変換して `create()` に渡す。無効な区間には `undefined` を返す。
- **振る舞い:** `isEmpty()` は境界だけの区間を判定する。`overlaps()` は空区間と隣接区間を重複とせず、共通する行を持つ区間を重複とする。`contains()` は内側の区間と空境界を包含するかを判定する。
- **不変条件:** 両端点は正確に行を指すための安全な整数で、`0 ≤ start ≤ end` を満たす。端点は読み取り専用とする。`start` と `end` が等しい場合は空区間で、挿入・削除の境界を表せる。

### DocumentChange (read model)

- **責務:** サイドバーに変更マークの判定結果を渡す。
- **保持する情報:** `path` と必須の `changeType`。本文、本文差分、行範囲は持たない。
- **生成条件:** `Document.toDocumentChange()` が `getChangeType()` から導出し、`undefined` でない場合だけ返す。サイドバーは種別を再判定せず、対応する `DocumentChange` がなければ変更なしとして扱う。

## ドメインルールと不変条件

1. `Document.path` は正規化済みのプロジェクトルート相対ソースファイルパスであり、独立した Document ID は設けない。Starlight route ID、URL、frontmatter の custom slug はドメイン上の識別子ではない。
2. 多言語の原本はそれぞれ異なるパスを持つ `Document` である。表示ページとの原本対応、locale、custom slug、削除ページ URL の解決は各連携機能が扱う。
3. ドメインモデルは Git、Astro/Starlight、Markdown/HTML の型や操作に依存しない。
4. 読み取り専用と非公開の制約は TypeScript の型契約で表す。

## Feature とドメインモデルの関係

| Feature / 層              | 責務とドメインモデルとの関係                                                                                               |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `document`                | 本書に定義する `Document`、`SourceChange`、`ChangeRange`、`LineRange`、`ChangeType`、`DocumentChange` を所有する。         |
| `comparison`              | ソース変更を検出し、変更済み `Document` を構築する。Document の変換操作を呼び出し `DocumentChange` の一覧を組み立てる。    |
| `body-diff`               | 追加・修正 `Document` の変更情報と `LineRange` の公開操作を本文差分の描画に使う。HTML/Markdown位置の解析・補正は保持する。 |
| `deleted-pages`           | `Document.getSourceChange()` で得た削除変更の変更前本文から削除ページを復元する。                                          |
| `sidebar`                 | `DocumentChange` を読み、Starlight の原本ルートに変更状態を表示する。                                                      |
| `integration/astro`       | 各 Feature の公開契約を Astro/Starlight に接続する。                                                                       |
| `display-mode` / `markup` | それぞれ表示状態と本文処理を担い、文書の変更種別は定義しない。                                                             |

Feature の依存方向、Git からの変更検出、パス索引、route・locale・slug の接続などの処理方式は、[全体アーキテクチャ](./architecture/)、[Git比較](./git-comparison/)、[本文差分](./line-diff-display/)、[サイドバーと削除ページ](./sidebar-diff-display/)に定義する。本書はそれらの手順を再掲しない。

## 外部技術との境界

`document` はプロダクトの文書・変更の意味だけを定義する。比較機能は外部変更情報をドメインモデルに対応付け、Astro/Starlight 連携機能はドメインパスをルート・表示先へ対応付ける。各外部技術の具体的な型、API、取得順序、ライフサイクルはドメインモデルに含めない。

入力形式の解釈は[比較](./git-comparison/#変更データ)と[本文差分](./line-diff-display/#行番号と描画位置)が担う。各Featureが生成する区間には本書の不変条件が適用される。入力検証と不変条件の共通原則は[実装規約](../rules/implementation-coding/#型とモジュール)を参照する。

Astro 統合での比較結果の受け渡しは[全体アーキテクチャ](./architecture/#ビルド時と開発時の流れ)を参照する。

## 関連設計

- [ADR-0001: Document を中心としたドメインモデル](./adr/0001-document-domain-model/)
- [全体アーキテクチャ](./architecture/)
- [Git比較と変更データ](./git-comparison/)
- [本文差分の生成と描画](./line-diff-display/)
- [サイドバーと削除ページ](./sidebar-diff-display/)
