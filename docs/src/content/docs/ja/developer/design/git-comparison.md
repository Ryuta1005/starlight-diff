---
title: Git比較と変更データの設計
description: 比較基準の確定、対象原本の列挙、内容の比較と分類、変更データの構造を定義する。
sidebar:
  order: 2
---

[ドキュメントの比較の仕様](../../specs/005_document-comparison/)のうち、比較基準・比較対象・性能・異常系に対応する。変更原本を取得し、表示用の変更データに変えるまでを扱う。

```d2 pad=20 title="比較基準の確定から変更データの生成までの5段階"
grid-rows: 1
grid-gap: 40

base: "1. 基準を\ncommit に固定"
list: "2. 対象原本を\n列挙"
same: "3. 同一内容を\n除外"
classify: "4. 追加・修正・\n削除に分類"
data: "5. 変更データを\n生成"

base -> list -> same -> classify -> data
```

## 比較処理と Git 入出力の境界

| `src/comparison/` 内のファイル               | 責務                                                        |
| -------------------------------------------- | ----------------------------------------------------------- |
| `application/prepare-diffs.ts`               | 変更一覧をまとめ、必要な文書の本文差分を計算する            |
| `application/ports/changed-source-reader.ts` | 変更原本の取得条件と取得インターフェースを定義する          |
| `application/ports/markdown-reader.ts`       | 本文のブロックとメタデータの読み取り方法を定義する          |
| `application/document-source-path.ts`        | 既定値または設定から原本ディレクトリのパスを求める          |
| `domain/document-change.ts`                  | 変更原本の型を定義し、追加・修正・削除を判定する            |
| `domain/plan-body-diff.ts`                   | 原本の変更行と本文ブロックを対応付ける                      |
| `infrastructure/git/git-source-adapter.ts`   | Git とファイルシステムから比較前後の原本を取得する          |
| `infrastructure/git/simple-git-client.ts`    | `simple-git` の作業ディレクトリと終了エラーの扱いを設定する |
| `infrastructure/markdown/markdown-reader.ts` | 原本から本文ブロック、タイトル、スラッグを読み取る          |

開発時もビルド時も `src/integration/astro/compare-documents.ts` が `prepareDiffs()` に `ChangedSourceReader` と `MarkdownReader` の実装を渡す。Git 側に渡すのはプロジェクトのパス、比較基準、比較対象の指定だけ。本文差分を省く `filesOnly` は `prepareDiffs()` が使う。削除ページのルートは[サーバー側で解決する](../architecture/#starlight-のルート解決)。

## 比較基準の確定と作業ツリーの取得

基準ブランチは比較のたびに一度だけ解決し、以降は同じコミット ID を使う。

```d2 pad=20 title="比較1回で実行する Git コマンドの順序"
shape: sequence_diagram

compare: "git-source-adapter.ts"
git: "Git"
disk: "作業ツリー"

compare -> git: "rev-parse --show-toplevel"
git -> compare: "リポジトリのルート" { style.stroke-dash: 4 }
compare -> git: "show-ref --verify --hash -- refs/heads/<baseBranch>"
git -> compare: "オブジェクト ID" { style.stroke-dash: 4 }
compare -> git: "rev-parse --verify <objectId>^{commit}"
git -> compare: "比較に使うコミット ID" { style.stroke-dash: 4 }
compare -> git: "ls-files（追跡済み + 未追跡）"
git -> compare: "作業ツリーの原本パス" { style.stroke-dash: 4 }
compare -> git: "ls-tree <commit>"
git -> compare: "基準の原本パスと blob ID" { style.stroke-dash: 4 }
compare -> git: "replace --list"
git -> compare: "置換参照の有無" { style.stroke-dash: 4 }
compare -> disk: "原本を読む"
compare -> git: "cat-file blob（必要な原本だけ）"
```

| 手順           | 守ること                                                                                                          |
| -------------- | ----------------------------------------------------------------------------------------------------------------- |
| ブランチ解決   | `refs/heads/` の完全一致だけを受け付ける。`main~1` などのリビジョン式、タグ、リモート追跡ブランチには解決しない。 |
| 原本の列挙     | `--exclude-standard` で未追跡ファイルに Git の除外設定を適用する。追跡済みファイルは通常どおり含める。            |
| パスの受け渡し | `-z` で区切り、`--literal-pathspecs` で名前を引用符やパターンとして解釈し直さない。                               |
| 範囲の限定     | 対象ディレクトリ、または開発時の原本1件に列挙を絞る。同じパスは一度だけ比較する。                                 |
| 副作用         | 作業ツリー・インデックス・参照を書き換えない。                                                                    |

### 対象原本の絞り込み

作業ツリーと基準コミットの両方の原本に、同じ条件を適用する。公開設定の意味は[原本のディレクトリと対象パターン](../../specs/004_plugin-configuration/#原本のディレクトリと対象パターン)を参照する。

```d2 pad=20 title="現行実装で原本が比較対象になるまでの判定"
direction: down

classes: {
  skip: { style: { fill: "#f3f4f6"; stroke: "#6b7280"; font-color: "#374151" } }
}

paths: "作業ツリーのパス ∪ 基準コミットのパス"
inside: "docsDir の\n内側？" { shape: diamond }
ext: "標準 loader の\nMarkdown／MDX拡張子？" { shape: diamond }
pattern: "docsPattern または\n標準 loader の既定条件に一致？" { shape: diamond }
target: "比較対象"
skip: "対象外" { class: skip }

paths -> inside
inside -> ext: "はい"
ext -> pattern: "はい"
pattern -> target: "はい"
inside -> skip: "いいえ"
ext -> skip: "いいえ"
pattern -> skip: "いいえ"
```

| 境界条件                                      | 扱い                                               |
| --------------------------------------------- | -------------------------------------------------- |
| `docsDir` を省略                              | `srcDir/content/docs` を使う                       |
| `docsDir` が作業ツリーにない                  | 基準側だけを列挙し、見つかった原本を削除として扱う |
| `docsDir` の実体がリポジトリの外              | 対象0件とする                                      |
| `docsPattern` が空、または除外条件だけ        | 対象0件として正常に終える                          |
| 作業ツリーに残るが Git の列挙に含まれない原本 | 対象外とし、削除とは扱わない                       |

`docsPattern` を指定した場合は、空文字列を除いた後、先頭が `!` のパターンを除外条件へ分ける。`!(…)` で始まる否定 extglob は、picomatch に渡す包含パターンとして扱う。除外条件は `!` を外したパターンと、その末尾に `/**` を付けたパターンを適用する。

#### 標準ローダーとの対応

ドット付きのパスは、Starlight の標準 `docsLoader()` の選択結果に合わせる。この判定を作業ツリーと基準コミットの両方に適用し、基準側で読み込まれない原本は削除ページの候補から外す。カスタムローダーの場合は、そのローダーに合わせて指定した `docsDir` と `docsPattern` を使う。

Starlight 0.43.4 の `docsLoader()` は、ファイル名の先頭が `_` ではない原本に一致する `**/[^_]*.{…}` を Astro の `glob()` に渡す。Markdown／MDX拡張子は `.markdown`、`.mdown`、`.mkdn`、`.mkd`、`.mdwn`、`.md`、`.mdx`。Astro 7.5.2 の初回読み込みは tinyglobby、開発時の更新監視は picomatch を使う。ビルドと開発サーバーで、通常のディレクトリにある `.draft.md` と `nested/.draft.md` は登録され、`.hidden/page.md` と `nested/.hidden/page.md` は登録されないことを確認した。

`docsPattern` を省略した場合は、上記Markdown／MDX拡張子に加えて、ファイル名が `_` で始まらず、親ディレクトリのいずれも `.` で始まらない原本を対象とする。Markdoc integration によって追加される `.mdoc` は対象外とする。これにより `.draft.md` と `nested/.draft.md` は比較対象に残り、`.hidden/page.md` と `nested/.hidden/page.md` は追加・修正・削除のどの比較候補にも入らない。明示パターンの照合では、検証した `*.md`、`!(private).md`、`.draft.md` などは、同じパターンを使った Astro の `glob()` と一致した。

### 原本比較の高速化

変更のない原本で `git cat-file` を起動しないことが目的である。読み取り済みの原本から Git と同じ blob ID を計算し、基準と一致すれば比較を終える。

```d2 pad=20 title="blob ID で同一内容を除外し、必要な基準 blob だけを読む判定"
direction: down

classes: {
  skip: { style: { fill: "#f3f4f6"; stroke: "#6b7280"; font-color: "#374151" } }
  changed: { style: { fill: "#fef9c3"; stroke: "#ca8a04"; font-color: "#713f12" } }
}

both: "前後両方に\nある？" { shape: diamond }
usable: "ID を\n使える？" { shape: diamond }
same: "計算した ID が\n基準と一致？" { shape: diamond }
read: "基準 blob を読む\n（基準にある場合）"
binary: "どちらかが\nバイナリ？" { shape: diamond }
bytes: "バイト列が\n同じ？" { shape: diamond }
unchanged: "変更なし・対象外" { class: skip }
changed: "変更あり" { class: changed }

both -> usable: "はい"
both -> read: "片方だけ"
usable -> same: "はい"
usable -> read: "いいえ"
same -> unchanged: "一致"
same -> read: "不一致"
read -> binary
binary -> unchanged: "はい"
binary -> bytes: "いいえ"
bytes -> unchanged: "同じ"
bytes -> changed: "異なる・片方だけ"
```

| 判定             | 条件                                                                                                         |
| ---------------- | ------------------------------------------------------------------------------------------------------------ |
| ID を使える      | 置換参照（`git replace`）が1件もなく、基準の ID が40桁（SHA-1）または64桁（SHA-256）の16進数である           |
| ID の計算        | `blob <バイト数>\0` と原本のバイト列を `node:crypto` でハッシュする。改行・文字コード・filter の変換はしない |
| バイナリ         | Git と同じく、先頭8,000バイトに NUL を含む                                                                   |
| 同時編集への備え | ID の計算と内容の比較に、同じ読み取りで得たバイト列を使う                                                    |

## 変更種別の判定

| 基準コミット | 作業ツリー | 内容   | 種別     | `before` | `after` | 本文差分           |
| ------------ | ---------- | ------ | -------- | -------- | ------- | ------------------ |
| なし         | あり       | —      | 追加     | なし     | あり    | ページ全体を追加   |
| あり         | あり       | 異なる | 修正     | あり     | あり    | ブロック単位で生成 |
| あり         | なし       | —      | 削除     | あり     | なし    | 作らない           |
| あり         | あり       | 同じ   | 変更なし | —        | —       | 作らない           |

開発時に原本1件だけを比較する場合、作業ツリーにない原本は返さない。削除は全原本を対象にした変更一覧で検出する。

## 変更データ

Git アダプターは `SourceChange` を返し、`prepare-diffs.ts` が変更一覧と本文差分にまとめる。削除原本のメタデータ読み取りでは、基準側 frontmatter の `slug` が真と評価されるとき、Astro の標準ローダーの `String(data.slug)` と同じ値を比較結果に渡す。大文字や前後を含む空白は文字列のまま保持する。偽と評価されるときは `slug` を省略する。`title` は従来どおり、文字列の前後の空白を除き、空でない値だけを渡す。エントリー ID、URL、アーカイブ ID は[削除ページを組み立てる段階](../sidebar-diff-display/#削除ページの生成)で求める。

```d2 pad=20 title="SourceChange から本文差分と変更一覧を作るデータの関係"
direction: down

change: "SourceChange（document-change.ts）" {
  shape: sql_table
  repoPath: "リポジトリ相対パス"
  sourcePath: "プロジェクト相対パス"
  before: "string | undefined"
  after: "string | undefined"
}

result: "prepareDiffs() の結果" {
  shape: sql_table
  diffs: "sourcePath → BodyDiff"
  files: "FileChanges"
}

files: "FileChanges" {
  shape: sql_table
  added: "sourcePath[]"
  modified: "sourcePath[]"
  deleted: "削除原本[]"
}

deleted: "削除原本" {
  shape: sql_table
  path: "docsDir 相対パス"
  slug: "string | undefined"
  title: "string | undefined"
  sourcePath: "プロジェクト相対パス"
  markdown: "基準側の原本"
}

change -> result: "分類・整形"
result.files -> files
files.deleted -> deleted
```

| 呼び出し方             | 使う場面                       | `diffs`        | `files`     |
| ---------------------- | ------------------------------ | -------------- | ----------- |
| 指定なし               | ビルド                         | 全原本         | 全原本      |
| `filesOnly: true`      | 開発時のサイドバー・削除ページ | 空（解析省略） | 全原本      |
| `sourcePath: "<原本>"` | 開発時の本文                   | 指定した1件    | 指定した1件 |

本文差分 `BodyDiff` の構造は[本文差分の生成と描画](../line-diff-display/#変更計画のデータ)で定義する。

## エラーの扱い

空文字列や空白だけの `baseBranch` は、比較開始前に `starlight-diff: baseBranch … must be a non-empty local branch name` として直接報告する。下表の処理で例外が発生した場合は、処理名と必要に応じて対象パスを付け、元の例外を `cause` に残す。

```text
starlight-diff ("<基準ブランチ>"): <処理名> ["<対象パス>"]: <原因>
```

| 段階           | 処理名                                                                     | 対象パス |
| -------------- | -------------------------------------------------------------------------- | -------- |
| 基準の確定     | `detect Git worktree`・`resolve local branch`                              | —        |
| 対象の列挙     | `locate docs sources`                                                      | ○        |
| 対象の列挙     | `list worktree sources`・`list baseline blobs`・`list replacement refs`    | —        |
| 原本ごとの比較 | `read worktree source`・`calculate worktree blob ID`・`read baseline blob` | ○        |
| 本文差分の計算 | `prepare body diff`                                                        | ○        |

Git の終了コードが0でなければ、標準エラーが空でも失敗とする。

## 設計判断

| 判断                                     | 理由                                                                                     | 行わないこと                                          |
| ---------------------------------------- | ---------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| 基準 blob とディスク上の内容を直接比べる | 未コミットの変更を扱える。削除をステージした後に同じパスを作り直しても、一つの変更になる | コミット間の比較、`git diff` と未追跡一覧の組み合わせ |
| `show-ref` で完全一致の参照を解決する    | リビジョン式や同名のタグを誤って受け付けない                                             | `rev-parse` だけで解決する                            |
| blob ID で同一内容を先に除外する         | 変更のない原本ごとのプロセス起動が、ページ遷移の待ち時間の主因になる                     | 全原本の基準 blob を読む                              |
| 置換参照があれば ID を使わない           | ID と実際に取得される内容が一致しない可能性がある                                        | 置換参照を無視する                                    |
| 変更候補の blob は1件ずつ読む            | 既存の呼び出しを再利用できる。一括取得は性能検証で必要になってから判断する               | 最初から一括取得を導入する                            |

## 検証設計

| 観点                 | 手段       | 確認すること                                                                                                                                                  |
| -------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 比較基準             | Vitest     | ローカルブランチだけに解決すること、失敗時の診断情報                                                                                                          |
| 比較対象             | Vitest     | 追加・修正・削除、除外パターン、未追跡・ステージ済みの変更、バイナリ                                                                                          |
| 削除原本のメタデータ | Vitest     | `slug: 123` は文字列の `123`、`slug: "  Guide Name  "` は大文字と前後を含む空白を保った文字列が比較結果に入る。`slug: 0` は省略し、`title` の前後の空白は除く |
| 読み取りの省略       | Vitest     | 同一 ID では `cat-file` を起動せず、修正・削除原本では読み取ること。SHA-1・SHA-256 の一時リポジトリと、改行を含むバイト列で確認する                           |
| 通常比較への切り替え | Vitest     | 置換参照がある場合（現行原本が置換前の ID と一致する条件を含む）と、桁数違い・非16進文字の ID で、変更あり・なしの両方を正しく判定すること                    |
| エラー伝播           | Vitest     | 基準 blob の読み取り失敗とハッシュ計算の失敗で、文脈と元の例外が残ること                                                                                      |
| 基準の更新           | Playwright | 比較用コミットを事前に作り、開発サーバーの稼働中に基準ブランチの参照だけを更新して、本文差分が変わること                                                      |
| 性能                 | 専用の計測 | [性能の受け入れ条件](../../specs/005_document-comparison/#比較処理の性能-1)に従い、同じ fixture・依存・ブラウザー・環境で改善前後の遷移時間と結果を比べること |

実行時間は通常の自動テストで判定せず、不要な `cat-file` の有無を回帰検証に使う。
