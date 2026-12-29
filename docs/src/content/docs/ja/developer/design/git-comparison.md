---
title: Git比較と変更データの設計
description: 比較基準の確定、対象原本の列挙、内容の比較と分類、変更データの構造を定義する。
sidebar:
  order: 2
---

[ドキュメントの比較の仕様](../../specs/005_document-comparison/)に対応する。`git.ts` と `prepare-diffs.ts` が、Git の状態を表示用の変更データに変えるまでを扱う。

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

## 比較基準の確定と作業ツリーの取得

基準ブランチは比較のたびに一度だけ解決し、以降は同じコミット ID を使う。

```d2 pad=20 title="比較1回で実行する Git コマンドの順序"
shape: sequence_diagram

compare: "git.ts"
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

[005-FR-002](../../specs/005_document-comparison/#fr-002比較対象) の選択は [解決済みの原本ディレクトリとパターン](../architecture/#原本選択条件の受け渡し) を入力とする。`git.ts` は原本の実パスを確認し、リポジトリ外なら対象0件とする。ディレクトリ自体が削除されていれば設定から解決したパスを使い、基準側の列挙を続ける。

1. 作業ツリーは `ls-files --cached --others --exclude-standard`、基準側は `ls-tree -r` の通常ファイルの blob を候補とする。リポジトリ内かつ原本ディレクトリ配下に限定し、原本ディレクトリからの相対パスを `/` 区切りにする。
2. `source-selection.ts` が各側を別々に同じ関数で選ぶ。候補のパスから親ディレクトリごとの子の一覧をメモリ上に作り、[tinyglobby の公開 API](https://superchupu.dev/tinyglobby/documentation#fs) に `globSync(pattern, { cwd: directory, expandDirectories: false, fs })` として渡す。`fs.readdirSync` は一覧内のファイルとディレクトリだけを返す。未知のディレクトリは空とし、実ディスクには探索を委ねない。結果は渡した候補との積に限定し、拡張子が `.md`・`.mdx` のものを残す。
3. 選んだパスをリポジトリ相対パスに戻し、両側の和集合に対して内容を比較する。作業ツリーの列挙には削除済みの追跡パスも入るため、実在と実パスのリポジトリ内への収まりを確認してから読み取る。基準側だけで選ばれても、作業ツリーに原本が残り Git の除外対象になっていれば削除扱いにしない。
4. 開発時の本文1件も指定されたパスに列挙を絞ったうえで同じ選択を通す。選択用の一覧は呼び出しの中だけで使う。基準側の展開、全ディスク走査、常駐キャッシュは不要となる。

例として `docs/viewer/` が Astro の `root`、`docs/` が原本ディレクトリなら、Git の `docs/specs/guide.md` は `specs/guide.md` で選択し、`../specs/guide.md` で現存ページの `filePath` と対応付ける。削除ページの表示用パスは `specs/guide.md` のまま使う。

### パターン照合の選定

Astro の `glob()` の初回読み込みに合わせる。従来の `picomatch` と独自の否定条件分解では `!viewer/` や `**/[!_]*.md` の選択が異なる。実ファイルの探索だけでは削除原本が欠落するため、同じ照合器へ Git の両側の一覧を渡す。ローダーの監視イベントによる選択の違いを Diff 側で再現しない。

直接依存の `picomatch` と開発用の `@types/picomatch` を、型を同梱する `tinyglobby`（検証版 0.2.17、MIT）に置き換える。Astro が利用している保守中のライブラリで、対応 Node.js で動作する。サーバー側でのみ使用し、間接依存には `fdir` と `picomatch` が残る。Astro の内部モジュールや依存の巻き上げには頼らない。更新時は次の[検証設計](#検証設計)で選択差と性能を確認する。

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

開発時に原本1件だけを比較する場合、作業ツリーにない原本は返さない。全原本の比較で検出した削除は [削除ページの生成](../sidebar-diff-display/#削除ページの生成) に渡す。

## 変更データ

`git.ts` は前後の内容だけを返し、`prepare-diffs.ts` が表示用の形にまとめる。`files.deleted` は両側の選択後に削除と判定した原本だけを持つ。

```d2 pad=20 title="SourceChange から本文差分と変更一覧を作るデータの関係"
direction: down

change: "SourceChange（git.ts）" {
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
  deleted: "DeletedDocument[]"
}

deleted: "DeletedDocument" {
  shape: sql_table
  id: "sourcePath の base64url"
  locale: "言語 | undefined"
  path: "原本ディレクトリからの相対パス"
  route: "元のページのパス"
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

| 観点                 | 手段       | 確認すること                                                                                                                                                                                                                                 |
| -------------------- | ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 比較基準             | Vitest     | ローカルブランチだけに解決すること、失敗時の診断情報                                                                                                                                                                                         |
| 比較対象             | Vitest     | Markdown／MDX、ドット付きファイル・ディレクトリ、アンダースコアで始まるファイル・ディレクトリ、カスタム `srcDir`、原本ディレクトリの不在、未追跡・ステージ済みの変更、実在する追跡解除・無視済み原本、バイナリ                               |
| 設定と選択           | Vitest     | 標準と明示指定、空配列、除外だけ、ディレクトリの除外、否定文字クラス、隠しファイル、リポジトリ境界を両側と本文1件で確認する。実ファイルでの glob と候補一覧からの結果を照合する                                                              |
| ローダーとの一致     | Playwright | Astro 下限・固定版で [005-FR-002](../../specs/005_document-comparison/#fr-002比較対象) の標準配置・サブディレクトリ・外部原本をビルドと開発で確認する。変更前後の `filePath` と比較結果を照合し、`slug`・`generateId` 変更時も本文を確認する |
| 開発時の更新         | Playwright | 外部原本の追加・修正・削除・復元は再起動なしで、共有設定変更は手動再起動後に [005-FR-006](../../specs/005_document-comparison/#fr-006比較結果の更新) を確認する                                                                              |
| 読み取りの省略       | Vitest     | 同一 ID では `cat-file` を起動せず、修正・削除原本では読み取ること。SHA-1・SHA-256 の一時リポジトリと、改行を含むバイト列で確認する                                                                                                          |
| 通常比較への切り替え | Vitest     | 置換参照がある場合（現行原本が置換前の ID と一致する条件を含む）と、桁数違い・非16進文字の ID で、変更あり・なしの両方を正しく判定すること                                                                                                   |
| エラー伝播           | Vitest     | 基準 blob の読み取り失敗とハッシュ計算の失敗で、文脈と元の例外が残ること                                                                                                                                                                     |
| 基準の更新           | Playwright | 比較用コミットを事前に作り、開発サーバーの稼働中に基準ブランチの参照だけを更新して、本文差分が変わること                                                                                                                                     |
| 性能                 | 専用の計測 | [005-NFR-001 の受け入れ条件](../../specs/005_document-comparison/#比較処理の性能-1)に従い、同じ fixture・依存・ブラウザー・環境で基準版と検証対象版の遷移時間と結果を比べること                                                              |

実行時間は通常の自動テストで判定せず、不要な `cat-file` の有無を回帰検証に使う。
