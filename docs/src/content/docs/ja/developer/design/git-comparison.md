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

- `domain/document-source-path` は既定・設定済みの docs root と、変更結果を参照する source key の正規化を扱う。これらはI/Oを伴わない比較Featureのパス規則であり、Feature外の利用者には `comparison/api` が提供する。
- `domain/match-documents` は `docsPattern` と対象拡張子から比較対象を選ぶ。Git やファイルシステムにはアクセスしない。
- `domain/source-change` は `ChangeKind` と `SourceChangeBase` を共通契約とし、`AddedSourceChange`・`ModifiedSourceChange`・`DeletedSourceChange` を `SourceChange` の判別可能な union として定義する。`sourcePath` は区切り文字を `/` にそろえたプロジェクト相対の原本キーである。追加は原本キー、修正は新旧原文と変更範囲、削除は原本キーと旧原文を持つ。追加後の本文は Astro が現在ページとして処理するため比較結果に重ねて保持しない。
- `compareSourceRanges` は新旧原文から `ChangeRange[]` を計算する純粋な domain 操作であり、同じ原文なら空配列を返す。通常の修正は Git hunk から範囲を取得し、Git hunk がない削除後の同一パス再作成時だけ adapter がこの操作で範囲を補う。
- `infrastructure/git/parse-patch` は Git の `--raw -z` レコードと hunk header を解析し、Git 固有のパッチ状態と行範囲にする。
- `infrastructure/git/read-changed-sources` は `simple-git` とファイルシステムで基準・作業ツリーの状態を取得する `ChangedSourceReader` adapter である。`FilePatch` の `A` / `M` / `D` と原本の実在状態を解釈して変更範囲を確定し、変更なしを除外して比較結果の variant を組み立てる。Git status・patch 型は domain に持ち込まない。
- `application/prepare-diffs` は reader を呼び出す比較ユースケースであり、`SourceChange[]` を本文差分と削除原本の `FileChanges` に組み立てる。
- `integration/astro/create-file-changes` は comparison と deleted-pages の API を型付きで組み合わせる。生成する virtual module は dev/build の比較結果と routing を渡す配線に限る。

依存は `comparison/api` から application と Git adapter、application から domain、Git adapter から application の reader 契約と domain へ向かう。Git 形式の解析と外部アクセスは infrastructure に留め、選択規則は domain、Feature の結果の組み立ては application が所有する。

## 変更種別の判定

| 原本                                 | 判定                                                       |
| ------------------------------------ | ---------------------------------------------------------- |
| 追跡済み                             | Git が検出した内容の変更を採用。正規化後に同じなら変更なし |
| 未追跡で基準にない                   | Git が除外していなければ追加                               |
| 基準にあり、作業側から消えた         | 削除。原本ディレクトリごと消えた場合も含む                 |
| Git 上は削除だが同じパスに原本が残る | 除外されていれば対象外。それ以外は同一パスで新旧を比較     |
| バイナリ                             | 対象外                                                     |

## 変更データ

Git のリポジトリ相対パスは取得に使い、以後は区切り文字を `/` にそろえたプロジェクト相対パスを原本キーとする。

- 現在の原本はキーで変更を引く。追加は種別だけ、修正は旧原文・変更行・本文先頭の行補正を持つ。本文とサイドバーが同じ索引を見る。変更なしと対象外は登録しない。
- 削除原本は原本キー・原本ルート相対パスと旧原文を[削除ページ](../sidebar-diff-display/)に渡す。取得済みの原文とファイル不在、選択対象外を区別し、読み取り失敗を削除や変更なしとして扱わない。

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
