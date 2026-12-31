---
title: 全体アーキテクチャ
description: 原文の位置と Git の変更行が、ページの描画時にどう結び付くかを示す。
sidebar:
  order: 1
---

## 実行コマンドと差分表示の流れ

Astro は本文の各要素に原文の位置を記録する。Git は基準ブランチから変わった行を返す。Starlight がページを描画するときに、同じ原本パスと行番号を使って両者を結び付ける。

```d2 pad=20 title="ページができるまで"
direction: down
md: "Markdown / MDX"
html: "Astro が保持する本文 HTML\n要素に原文の位置を記録"
git: "基準コミットと作業ツリー"
changes: "原本別の変更種別・行範囲\n必要な旧原本"
page: "Starlight の本文に差分を適用"
archives: "削除ページと専用 URL"
links: "標準サイドバー"
browser: "ブラウザーで表示を切り替え"
md -> html
git -> changes
html -> page
changes -> page
changes -> archives: "削除原本"
archives -> links: "同じ言語のリンク"
archives -> browser
changes -> links: "追加・修正の種別"
page -> browser
links -> browser
```

## 責務と依存方向

最初に `integration/astro/` が設定を検証し、原本の選択条件とブラウザーに渡す初期値を確定する。Git の比較結果と Astro が変換した本文を別々に取得し、ページ生成時に結び付ける。

| 入力                                  | 担当                                                       | 出力                                              |
| ------------------------------------- | ---------------------------------------------------------- | ------------------------------------------------- |
| 基準ブランチ、原本ルート、選択条件    | [comparison](../git-comparison/)                           | 現存原本の索引と削除原本の一覧                    |
| 表示する原本の変更、位置情報付き HTML | [body-diff](../line-diff-display/)                         | 現在の本文に変更箇所を示した HTML                 |
| 削除原本                              | [deleted-pages](../sidebar-diff-display/#削除ページの生成) | 専用 URL とリンク情報、指定された一件の本文・目次 |
| 比較結果と削除ページ情報              | `integration/astro`                                        | 各 Feature の結果を結合した virtual module 契約   |
| 現在のルート、変更種別、削除リンク    | [sidebar](../sidebar-diff-display/)                        | 変更の印と削除グループを加えた標準の項目          |
| 初期値・保存値・読者の操作            | [display-mode](../display-mode-switch/)                    | ページ全体の表示状態、ボタンと読み上げ情報        |

比較に Astro や HTML の型を持ち込まない。本文と削除ページは、過去の Markdown を静的な要素に変換する処理を共有する。サイドバーは過去の本文を解析しない。各機能のスタイルが共通の表示状態を参照する。

## Feature の公開境界と内部構造

以下は移行先の設計である。現行コードには移行前の直接参照が残る。

`body-diff`、`comparison`、`deleted-pages`、`display-mode`、`markup`、`sidebar` を Feature とする。各 Feature は `api/index.ts` を他 Feature と Astro 統合に公開し、実装を `internal/` に置く。各 Feature 内には必要なレイヤーだけを設ける。npm 利用者への公開は別の境界であり、`package.json` の `exports` を正とする。既存の `starlight-diff/components/DiffToggle.astro` は実体を直接指し、公開用ラッパーを追加しない。

| 依存元         | 同一 Feature 内で依存できるレイヤー               |
| -------------- | ------------------------------------------------- |
| api            | presentation、infrastructure、application、domain |
| presentation   | application、domain                               |
| infrastructure | application、domain                               |
| application    | domain                                            |
| domain         | なし                                              |

同一レイヤー内の依存も許可する。他 Feature の `internal/` は型だけでも参照しない。型依存を含め Feature 間の循環を禁止する。処理を提供するファイル名は原則として動詞で始め、モデルやデータ構造は名詞で表す。HAST のように処理の中心となる既存表現は必要に応じて使い、形式をそろえるためだけの中間モデルやレイヤーを作らない。

### Feature 間の依存

- `integration/astro` は各 Feature の API を組み立てる。
- `body-diff` は `comparison` と `markup`、`deleted-pages` は `comparison` の `DeletedSource` 型と `markup` API、`sidebar` は `comparison` の変更結果型に依存する。
- `deleted-pages` は `DeletedSource[]` と自 Feature が所有するルーティング契約を受け、削除ページ情報と指定ページの本文を返す。現存原本の変更状態は扱わない。
- `integration/astro` は比較結果の `diffs` から現存原本の変更状態を解決し、`comparison` の削除原本を `deleted-pages` に渡す。両 Feature の結果を sidebar 用 virtual module の契約にまとめる。
- `comparison` は変更種別のドメイン型 `ChangeKind` を公開する。`FileChanges.diffs` の描画用表現 (`new-page` または変更前本文・範囲) は変更種別と別の契約として維持する。
- `comparison` は Markdown の行補正を求めるため `markup` の API に依存する。`markup` は比較結果に依存しない。
- `display-mode` は独立した表示状態を管理する。`markup` は過去の Markdown の安全な変換と位置合わせを提供する。

`comparison/api` は Git adapter を生成し、変更原本を読む契約と共に application の比較処理を呼び出す。application は具体的な Git 実装を参照しない。公開対象は呼び出し側に必要な比較操作、原本パス操作と結果型とし、reader や Git の内部型は公開しない。

### Astro の接続とリソース

Astro への登録が必要なコンポーネント、middleware、CSS のパスは所有 Feature の API が提供し、統合層はその値を使用する。Feature の内部パスを統合層で組み立てない。Feature 内で完結する描画補助処理は公開しない。

現在のルート情報を読む契約は、`body-diff` と `display-mode` がそれぞれ必要な情報を定義し、所有する。本文側には route の有無、entry の collection・id・filePath、Content の有無を渡し、表示切り替え側には collection・filePath・Content の有無を渡す。削除ページ側は既定 entry ID、URL、slug からロケールを得る関数の契約を所有し、Astro 統合が virtual routing module を適合させる。各契約の宣言は所有 Feature に置き、Astro 統合が契約を実装して virtual module を供給する。統合層は `Astro.locals.starlightRoute` の取得と、Starlight ページ外で発生する既知の例外を未取得として扱う処理を担う。取得不能時の既存の props と entry 照合、削除ページの印、404 判定は維持する。virtual module の宣言、提供元、利用先を依存契約として記録し、Feature から統合層への逆依存を含む静的解析で見えない接続も検査・レビューする。契約の分離に不要な実装や抽象化は強制しない。

### 依存の自動検証

dependency-cruiser を TypeScript の依存検査の第一候補とする。型だけの依存を含む設定とフォルダ単位の循環検査を使い、Feature 境界とレイヤー方向を検査する。通常・型 import、再 export、静的文字列の動的 import と、意図的な違反を含む fixture で確認する。`.astro` の内部、生成された virtual module、動的に組み立てたパスは検査対象から漏れ得る。既存ツールで Astro 内の import を補完できるか実装時に確認し、TypeScript と Astro にまたがる循環も含め検出範囲と未検出範囲を明示する。大規模な独自解析器は導入しない。

## ビルド時と開発時の流れ

|                            | 開発サーバー                                               | 静的ビルド                                   |
| -------------------------- | ---------------------------------------------------------- | -------------------------------------------- |
| 基準の確定                 | ページ要求ごと                                             | `astro:build:start` で一度                   |
| 比較結果の共有             | 同じ要求の本文とサイドバーで共有。次の要求には持ち越さない | サーバー用の仮想モジュールから各ページが参照 |
| 原文を変更せず基準だけ更新 | 次の再読み込みで反映                                       | 次のビルドで反映                             |

Astro が再利用する HTML に比較結果を焼き込まない。変更行は、位置情報を持つ本文を `MarkdownContent` が受け取った時点で適用する。基準ブランチの監視やキャッシュの強制クリアは不要になる。

## プラグイン設定

[公開設定](../../specs/004_plugin-configuration/#設定項目)のうち、`baseBranch` の省略で比較を無効にする。手動配置したボタンが無効状態を判別できるよう内部設定を供給し、`DiffToggle.astro` の静的 import が解決できる対応する virtual module も登録する。比較無効の設定で手動配置した `DiffToggle` のビルドと動作を確認する。空白だけのブランチ名は比較エラー、boolean 以外の `defaultVisible` は設定エラーとする。

有効時は Markdown 変換、本文、ヘッダー、テーマ選択、CSS、初期状態と操作用スクリプトを登録し、既存のコンポーネントを包む。ルート middleware が使えるときはサイドバーと削除ページのルートも登録する。初期表示が OFF でも比較する。

### Starlight のルート解決

現在のページは `Astro.locals.starlightRoute` の原本を使う。サイドバーには全ルート、削除ページには既定 ID・ロケール・URL の解決が必要になる。公開 API で得られない値は、サーバー用の仮想モジュール内で Astro の `getContentEntryIdAndSlug` と Starlight の routing・slugs・format-path に接続する。互換性はカスタムスラッグ、翻訳、ファイル出力の統合テストで確認する。

## ブラウザーとの境界

ブラウザーには描画したページと、切り替えに必要な初期設定だけを渡す。Git クライアント、比較データ、原本の絶対パスをクライアントへ配布しない。OFF は表示の切り替えなので、公開サイトの HTML から過去の文言を秘匿する機能には使えない。

## 技術構成

対応バージョンはプラグインの `package.json` の peerDependencies に従う。標準の Sätteri で位置を取得し、Git 操作には simple-git、ファイル選択には picomatch、表示語の比較と再作成原本の差分には jsdiff を使う。Sätteri で読み取った HTML は HAST で編集し、hast-util-to-html で出力する。
