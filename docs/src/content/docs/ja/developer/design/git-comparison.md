---
title: Git比較と変更データの設計
description: 基準の固定、Git の行範囲、未追跡原本の扱いを説明する。
sidebar:
  order: 2
---

## 比較基準の確定と作業ツリーの取得

[比較の仕様](../../specs/005_document-comparison/)に従い、ローカルブランチの先端と現在の作業ツリーを比較する。Git の操作はサーバー内で完結する。

1. Astro のルートからリポジトリを探し、`refs/heads/<baseBranch>` の完全一致でコミット ID を一度確定する。過去の本文も同じコミットから取得する。
2. 追跡原本は `git diff --no-renames --histogram -U0 <commit> -- <path>` で調べる。インデックスを含む作業中の最終状態を比較し、移動は旧パスの削除と新パスの追加に分ける。外部 diff や textconv による表示用変換は行わない。
3. `git ls-files --others --exclude-standard` で未追跡原本を補う。対象パスの受け渡しはリテラルとし、列挙には NUL 区切りを使う。空白や改行を含む名前も一つのパスとして扱う。

### 対象原本の絞り込み

基準側・作業側に同じ [docsDir と docsPattern](../../specs/004_plugin-configuration/#fr-002原本のディレクトリと対象パターンの指定) を適用する。既定では Starlight の docsLoader に合わせ、先頭が `_` の原本と隠しディレクトリを除く。プロジェクト相対の原本パスと Git のリポジトリ相対パスを区別し、リポジトリ外の実体は読まない。

対象拡張子、既定の glob、包含・除外パターンの解釈は比較対象を決める domain の規則とする。Git adapter は domain が提供する照合関数でパスを選別し、Git 固有の取得と比較を担う。glob の照合には `picomatch` を使う。

## comparison の内部レイヤー

- comparison は共有文書モデルを [`document/api`](../document-domain/) から参照し、同じ概念を定義しない。
- `domain/document-source-path` は既定・設定済みの docs root と、変更結果を参照する source path の正規化を扱う。これらは I/O を伴わない比較 Feature のパス規則であり、Feature 外の利用者には `comparison/api` が提供する。
- `domain/match-documents` は `docsPattern` と対象拡張子から比較対象を選ぶ。Git やファイルシステムにはアクセスしない。
- `compareSourceRanges` は新旧原文から document domain の `ChangeRange[]` を計算する比較用の純粋な操作であり、同じ原文なら空配列を返す。通常の修正は Git hunk から範囲を取得し、Git hunk がない削除後の同一パス再作成時だけ adapter がこの操作で範囲を補う。
- `infrastructure/git/parse-patch` は Git の `--raw -z` レコードと hunk header を解析し、Git 固有のパッチ状態と行範囲にする。
- `infrastructure/git/read-changed-sources` は `simple-git` とファイルシステムで比較状態を取得する `ChangedDocumentReader` adapter である。Git の状態と原本の実在状態を解釈し、変更ソースを `document/api` の変更済み `Document` として返す。
- `application/compare-documents` は reader を呼び出し、変更済み `Document[]` からサイドバー用の `DocumentChange[]` を一度導出する。モデルの多重度と導出規則はドメイン設計書を参照する。
- `integration/astro` は comparison と deleted-pages の API を型付きで組み合わせる。生成する virtual module は dev/build の比較結果と routing を渡す配線に限り、変更種別を再判定しない。

依存は `comparison/api` から application と Git adapter、application から比較用 domain と `document/api`、Git adapter から application の reader 契約と `document/api` へ向かう。Git 形式の解析と外部アクセスは infrastructure に留め、選択規則は comparison domain、共有文書の意味は document domain、読み取りモデルへの投影は comparison application が所有する。

## 変更種別の判定

| 原本                                 | 判定                                                       |
| ------------------------------------ | ---------------------------------------------------------- |
| 追跡済み                             | Git が検出した内容の変更を採用。正規化後に同じなら変更なし |
| 未追跡で基準にない                   | Git が除外していなければ追加                               |
| 基準にあり、作業側から消えた         | 削除。原本ディレクトリごと消えた場合も含む                 |
| Git 上は削除だが同じパスに原本が残る | 除外されていれば対象外。それ以外は同一パスで新旧を比較     |
| バイナリ                             | 対象外                                                     |

## 変更データ

Git のリポジトリ相対パスは取得に使う。ドメインの `Document.path` は区切り文字を `/` にそろえたプロジェクトルート相対パスとする。Starlight manifest の `entry.filePath` も同じ規則で正規化して照合し、route ID・href・custom slug は原本キーとして使わない。

- 変更された原本だけを `Document` として出力する。追加は種別だけ、修正は旧原文・新旧行範囲・本文先頭の行補正に必要な情報を持つ。サイドバー向け `DocumentChange` は Document から一度導出し、本文や範囲を複製しない。変更なしと対象外は変更結果に登録しない。
- 削除原本は削除 `Document` のパス・変更前原文を[削除ページ](../sidebar-diff-display/)に渡す。取得済みの原文とファイル不在、選択対象外を区別し、読み取り失敗を削除や変更なしとして扱わない。

Astro 統合のパス索引と lookup の計算量は[全体アーキテクチャ](./architecture/)に定義する。comparison は変更対象のみを返し、変更のない全現存文書を列挙・生成しない。

削除をステージした後で同じパスに未追跡ファイルを作ると、Git のパッチには削除だけが現れる。作業ツリーに同じパスの原本があれば削除結果にせず、`modified` として旧原本と現行原本を比較する。この場合は adapter が `compareSourceRanges` を呼び出し、空配列なら変更なしとして除外する。

修正ページでは、差分の各 `@@` 行を旧側・新側の開始行と行数に変換する。行番号は1始まり。行数省略は1、0はその行の直後の境界を表す。

| Git の出力        | 意味                                  |
| ----------------- | ------------------------------------- |
| `@@ -3,0 +4,2 @@` | 新しい4〜5行を追加                    |
| `@@ -3,4 +2,0 @@` | 旧3〜6行を削除。新2行目の後が挿入位置 |
| `@@ -12 +10 @@`   | 旧12行目を新10行目に置換              |

行範囲を[本文の要素](../line-diff-display/)に対応付ける。旧文の復元には囲みやリストの文脈が必要なため、削除行の断片だけで Markdown を解析しない。

## エラーの扱い

変更なしと取得失敗を区別する。基準が存在しない場合はブランチ名、入出力の失敗には操作と分かる範囲で対象を添え、元の例外を保持する。差分表示が OFF のときも同じ扱いとする。
