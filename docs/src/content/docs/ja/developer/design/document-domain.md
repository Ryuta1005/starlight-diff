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
| 変更種別 (`ChangeType`)     | `added`、`modified`、`deleted` のいずれか。変更なしを表す値はない。                              |
| 変更範囲 (`ChangeRange`)    | 一つの変更箇所について、変更前と変更後の行範囲を対で表す。                                       |
| 行範囲 (`LineRange`)        | 行の開始位置と終了位置。0始まり、終端を含まない半開区間で表す。                                  |
| 文書変更 (`DocumentChange`) | 変更のある文書のパスと変更種別だけを持つ、サイドバー向けの読み取りモデル。                       |

## モデル間の関係

```text
Document
  path: 文書を識別するパス
  sourceChanges: SourceChange 0..1
  getChangeType(): 変更なしなら未定義、変更があればその種別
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

### Document

- **責務:** 論理文書を識別し、その文書に属するソース変更をまとめる。
- **保持する情報:** `path` と `sourceChanges`。
- **振る舞い:** `getChangeType()` は、変更がなければ `undefined`、変更があれば唯一の `SourceChange.type` を返す。
- **多重度:** 一つの `Document` は `SourceChange` を0件または1件持つ。この上限は型で表す。

### SourceChange

- **責務:** 一つのソースファイルに対する変更事実を表す。
- **保持する情報:** `type` と、その変更種別に必要な情報。`added` は変更後本文を重複して持たない。`modified` は変更前後の本文と型で保証された一件以上の `ChangeRange` を持つ。`deleted` は変更前本文を持つ。
- **識別:** ソースパスは包含する `Document.path` が担う。`SourceChange` に別のソースパスを持たせない。

### ChangeRange と LineRange

- **責務:** `ChangeRange` は変更箇所の前後位置を対で保持する。`LineRange` は片側の行区間を表す。
- **保持する情報:** `ChangeRange` は `before` と `after` の二つの `LineRange` を持ち、各 `LineRange` は `start` と `end` を持つ。
- **不変条件:** 行範囲は0始まりの半開区間である。挿入・削除では片側の範囲長が0になり得る。

### DocumentChange (read model)

- **責務:** サイドバーに変更マークの判定結果を渡す。
- **保持する情報:** `path` と必須の `changeType`。本文、本文差分、行範囲は持たない。
- **生成条件:** `Document.getChangeType()` が `undefined` でない `Document` からだけ導出する。サイドバーは種別を再判定せず、対応する `DocumentChange` がなければ変更なしとして扱う。

## ドメインルールと不変条件

1. `Document.path` は正規化済みのプロジェクトルート相対ソースファイルパスであり、独立した Document ID は設けない。Starlight route ID、URL、frontmatter の custom slug はドメイン上の識別子ではない。
2. 多言語の原本はそれぞれ異なるパスを持つ `Document` である。表示ページとの原本対応、locale、custom slug、削除ページ URL の解決は各連携機能が扱う。
3. ドメインモデルは Git、Astro/Starlight、Markdown/HTML の型や操作に依存しない。

## Feature とドメインモデルの関係

| Feature / 層              | 責務とドメインモデルとの関係                                                                                       |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `document`                | 本書に定義する `Document`、`SourceChange`、`ChangeRange`、`LineRange`、`ChangeType`、`DocumentChange` を所有する。 |
| `comparison`              | ソース変更を検出し、変更済み `Document` を構築する。`Document.getChangeType()` から `DocumentChange` を導く。      |
| `body-diff`               | 追加・修正 `Document` の変更情報を本文差分の描画に使う。                                                           |
| `deleted-pages`           | 削除 `Document` の変更前本文から削除ページを復元する。                                                             |
| `sidebar`                 | `DocumentChange` を読み、Starlight の原本ルートに変更状態を表示する。                                              |
| `integration/astro`       | 各 Feature の公開契約を Astro/Starlight に接続する。                                                               |
| `display-mode` / `markup` | それぞれ表示状態と本文処理を担い、文書の変更種別は定義しない。                                                     |

Feature の依存方向、Git からの変更検出、パス索引、route・locale・slug の接続などの処理方式は、[全体アーキテクチャ](./architecture/)、[Git比較](./git-comparison/)、[本文差分](./line-diff-display/)、[サイドバーと削除ページ](./sidebar-diff-display/)に定義する。本書はそれらの手順を再掲しない。

## 外部技術との境界

`document` はプロダクトの文書・変更の意味だけを定義する。比較機能は外部変更情報をドメインモデルに対応付け、Astro/Starlight 連携機能はドメインパスをルート・表示先へ対応付ける。各外部技術の具体的な型、API、取得順序、ライフサイクルはドメインモデルに含めない。

## 関連設計

- [ADR-0001: Document を中心としたドメインモデル](./adr/0001-document-domain-model/)
- [全体アーキテクチャ](./architecture/)
- [Git比較と変更データ](./git-comparison/)
- [本文差分の生成と描画](./line-diff-display/)
- [サイドバーと削除ページ](./sidebar-diff-display/)
