---
title: 全体アーキテクチャ
description: 製品モジュールの配置、依存方向、公開境界と差分表示の実行経路を定義する。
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

## モジュールの分類と配置

`packages/starlight-diff/src/` 配下の分類は、製品内でそのモジュールが所有する責務で決める。

| 分類           | 責務と配置                                                                                                                                                   |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `domain/`      | 複数の機能が同じ意味と不変条件で扱う製品概念を所有する。`domain/document/` が文書の識別、変更状態、行範囲のモデルと振る舞いを定義する。                      |
| `features/`    | 各機能のユースケースと固有の判断・表示を所有する。`bodyDiff/`、`comparison/`、`deletedPages/`、`displayMode/`、`sidebar/` を置く。                           |
| `shared/`      | 複数の機能が同じ契約で利用する技術処理を所有する。`shared/markup/` が過去の本文の変換と原本座標に関わる処理を提供する。                                      |
| `integration/` | フレームワークとの接続、モジュールの組み立て、実行ライフサイクルの管理と境界でのデータ変換を担う。Astro / Starlight との接続は `integration/astro/` に置く。 |
| パッケージ入口 | `src/index.ts` が npm パッケージのルート入口となる。公開する入口は `package.json` の `exports` で定義する。                                                  |

製品全体の分類と、Feature 内部で処理を分けるレイヤーは独立した設計である。比較対象の照合規則や本文差分のブロック判定など、機能固有のドメインは所有 Feature の `internal/domain/` に置く。各処理の配置を判断するときは[実装規約](../../rules/implementation-coding/#モジュールとレイヤーの配置)を参照する。

## 責務と依存方向

`integration/astro/plugin.ts` は Composition Root として設定を検証し、Feature API と Astro 接続を組み立てる。`runtime/` は Feature の組み立てと request・build の実行ライフサイクルを管理する。`infrastructure/` は Astro / Starlight 固有の Adapter と virtual module の生成・型契約・JSON 復元を担う。Git の比較結果と Astro が変換した本文を別々に取得し、ページ生成時に結び付ける。

`infrastructure/virtualModules/` がシリアライズ、JSON 復元、virtual module 生成を扱う。`runtime/` から `infrastructure/` への直接依存は禁止する。

| 入力                                             | 担当                                                       | 出力                                              |
| ------------------------------------------------ | ---------------------------------------------------------- | ------------------------------------------------- |
| 基準ブランチ、原本ルート、選択条件               | [comparison](../git-comparison/)                           | 変更済み `Document` の一覧                        |
| 変更済み `Document`、位置情報付き HTML           | [body-diff](../line-diff-display/)                         | 現在の本文に変更箇所を示した HTML                 |
| 削除 `Document`                                  | [deleted-pages](../sidebar-diff-display/#削除ページの生成) | 専用 URL とリンク情報、指定された一件の本文・目次 |
| 比較結果と削除ページ情報                         | `integration/astro`                                        | 各 Feature の公開契約を接続する virtual module    |
| 現在のルート、`DocumentChangeStatus`、削除リンク | [sidebar](../sidebar-diff-display/)                        | 変更の印と削除グループを加えた標準の項目          |
| 初期値・保存値・読者の操作                       | [display-mode](../display-mode-switch/)                    | ページ全体の表示状態、ボタンと読み上げ情報        |

比較に Astro や HTML の型を持ち込まない。`comparison` が詳細変更を持つ `Document` を構築し、変更済み文書から `DocumentChangeStatus` を導出する。`integration/astro` は比較結果ごとに `Document` と `DocumentChangeStatus` をそれぞれ一度だけパス索引化して各Featureに供給する。索引構築は変更済み文書数 `C` に対して `O(C)`、パス検索は平均 `O(1)` とし、サイドバー索引には `DocumentChangeStatus` のみを保持する。各機能のスタイルが共通の表示状態を参照する。

### 本文処理の共有

`body-diff` と `deleted-pages` は、過去の本文を同じ条件で表示するため、`shared/markup` の `markdownBody`、`removedContent`、`text` を共有する。`markdownBody` は生 HTML を無効にして原本を Markdown として HAST に変換し、MDX のコードを実行しない。`removedContent` は過去のリンクや入力要素の操作を取り除き、画像を代替テキストに置き換える。`text` は表示テキストを取り出し、本文差分のテキスト比較と削除ページの目次に使う。

`lineOffset` の利用元は `body-diff`。Astro が Markdown の本文先頭を詰めることで生じる行番号のずれを補正する。MDX の補正値はゼロとする。`lineOffset` と `markdownBody` は、`astro/markdown` の `extractFrontmatter` でメタデータ部分を見つけ、原本の行番号を保つ内部関数 `sourceBody` を共有する。

## Feature の公開境界と内部構造

`domain/document/`、各 Feature、`shared/markup/` は `api/index.ts` を他モジュールからの入口とし、実装を `internal/` に置く。型参照・再エクスポートにも同じ境界を適用する。Feature が所有する virtual module の型宣言も `api/` に置く。`src/index.ts` は `integration/astro/plugin.ts` に接続する。npm の `exports` が提供する `starlight-diff/components/DiffToggle.astro` はコンポーネントの実体を直接指す。

Feature は既存のレイヤーとその責務を維持し、機能に必要なレイヤーだけを置く。製品内の配置を移すときは `api/` と `internal/` の内部構造を保つ。実装は `internal/` 配下の対応するレイヤーに置き、`api/` には公開契約を置く。

| 配置                       | 責務                               | 同一 Feature 内で依存できる他レイヤー             |
| -------------------------- | ---------------------------------- | ------------------------------------------------- |
| `api/`                     | 他モジュールに公開する契約         | presentation、infrastructure、application、domain |
| `internal/domain/`         | Feature 固有のドメインモデルと規則 | なし                                              |
| `internal/application/`    | ユースケースと処理の組み立て       | domain                                            |
| `internal/infrastructure/` | 外部技術との接続と入出力           | application、domain                               |
| `internal/presentation/`   | 表示とユーザーインターフェース     | application、domain                               |

同一レイヤー内の依存も許可する。`comparison` は `api/`、`internal/application/`、`internal/domain/`、`internal/infrastructure/git/` を持つ。`sidebar` の内部レイヤーは `internal/presentation/` のみである。レイヤーをそろえるための空ディレクトリは追加しない。処理を提供するファイル名は原則として動詞で始め、モデルやデータ構造は名詞で表す。HAST のように処理の中心となる既存表現は必要に応じて使う。

<a id="feature-間の依存"></a>

### モジュール間の依存

次の表は `src/` 内の直接参照を許可する契約である。実際の import から許可先を作らない。表にないモジュール間の直接参照は、型だけの参照も含めて禁止する。とくに Feature や共有モジュールから統合層を直接参照できない。`domain/document` は、外部パッケージやフレームワークからも独立する。

| 依存元                  | 直接依存できるモジュール                                                                                                           |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `index.ts`              | `integration/astro`                                                                                                                |
| `integration/astro`     | `domain/document`、`features/bodyDiff`、`features/comparison`、`features/deletedPages`、`features/displayMode`、`features/sidebar` |
| `features/bodyDiff`     | `domain/document`、`features/comparison`、`shared/markup`                                                                          |
| `features/comparison`   | `domain/document`                                                                                                                  |
| `features/deletedPages` | `domain/document`、`shared/markup`                                                                                                 |
| `features/displayMode`  | なし                                                                                                                               |
| `features/sidebar`      | `features/comparison`                                                                                                              |
| `domain/document`       | なし                                                                                                                               |
| `shared/markup`         | なし                                                                                                                               |

`body-diff` の Astro コンポーネントと `sidebar` の middleware は `comparison` の API で原本パスを正規化する。`sidebar` に渡す文書の変更状態は統合層が用意する。モデルの意味と不変条件は[ドメイン設計書](../document-domain/)を参照する。

### Astro の接続とリソース

Astro への登録が必要なコンポーネント、middleware、CSS のパスは所有 Feature の API が提供し、統合層はその値を使用する。Feature の内部パスを統合層で組み立てない。Feature 内で完結する描画補助処理は公開しない。

現在のルート情報を読む契約は、`body-diff` と `display-mode` がそれぞれ必要な情報を定義し、所有する。本文側には route の有無、entry の collection・id・filePath、Content の有無を渡し、表示切り替え側には collection・filePath・Content の有無を渡す。削除ページ側は既定 entry ID、URL、slug からロケールを得る関数の契約を所有し、Astro 統合が virtual routing module を適合させる。統合層は `Astro.locals.starlightRoute` の取得と、Starlight ページ外で発生する既知の例外を未取得として扱う処理を担う。取得不能時には既存の props と entry 照合を使う。削除ページの表示判定には `Astro.locals.starlightDiffDeletedPage` を使い、404 の判定を維持する。

実行時は `integration/astro/infrastructure/virtualModules/` が `virtual:starlight-diff/` で始まる以下のモジュールを供給する。`body-route` と `display-route` の型契約はそれぞれ所有 Feature の `api/route.d.ts` に置く。その他の型宣言は必要に応じて供給元の `virtual.d.ts` に置く。

| ID の末尾                              | 主な利用先・用途                                                                              |
| -------------------------------------- | --------------------------------------------------------------------------------------------- |
| `body-route`、`markdown-content`       | `body-diff` が本文のルートと元の描画コンポーネントを取得する                                  |
| `display-route`、`original-components` | `display-mode` が表示対象のルートと元のコンポーネントを取得する                               |
| `document-reader`                      | `body-diff`、`deleted-pages`、`sidebar` が文書や削除ページ、変更状態を取得する                |
| `documents`、`starlight-routing`       | `document-reader` が比較結果とルーティングを取得する。`sidebar` も `starlight-routing` を使う |
| `config`、`client`                     | 表示切り替えの設定を渡し、ブラウザーから `display-mode` を初期化する                          |

### 依存の自動検証

`npm run check:dependencies` は dependency-cruiser で TypeScript の通常・型 import、再エクスポート、静的文字列の動的 import を検査する。ambient 宣言内の import も検査対象とする。非循環であることを検証した明示許可表と解決済みの依存を照合し、モジュール間の循環を防ぐ。ファイル単位の循環、他モジュールの内部への参照、レイヤー間の依存方向も検査する。同じ検査の入口で、分類直下への実装ファイルの配置、未登録モジュール、レイヤー外の実装ファイルを検出する。正常例と意図的な違反は `npm run test:dependencies` の fixture で確認する。

`.astro` 内の import、生成された virtual module の import、登録 URL、およびこれらを経由する循環は、この依存検査では網羅できない。接続元・接続先と生成コードをソースで照合し、開発サーバーと静的ビルドの E2E で解決と動作を確認する。

## ビルド時と開発時の流れ

|                            | 開発サーバー                                               | 静的ビルド                                                |
| -------------------------- | ---------------------------------------------------------- | --------------------------------------------------------- |
| 基準の確定                 | ページ要求ごと                                             | `astro:build:start` で一度                                |
| 比較結果と Reader の共有   | 同じ要求の本文とサイドバーで共有。次の要求には持ち越さない | 仮想モジュールで文書を一度復元し、Reader を各ページで共有 |
| 原文を変更せず基準だけ更新 | 次の再読み込みで反映                                       | 次のビルドで反映                                          |

静的ビルド時、`infrastructure/virtualModules/` はサイトごとの比較結果をJSON化し、ビルド用仮想モジュールに埋め込む。詳細な文書JSONは `path` と0件または1件の `documentChanges` を持ち、変更種別に応じて本文と変更範囲を含む。比較結果の `documentChangeStatuses` は `path` と必須の `changeType` のみを持つ。行範囲の端点は `start` と `end` で表す。モジュールの評価時に `restoreDocument()` を文書ごとに一度呼び、`Document` のコンストラクターと `LineRange.create()` で詳細モデルを復元する。削除本文の解析は削除ページ生成時まで遅延する。JSON表現の型は復元処理の内部に置く。開発時は比較で生成した `Document` をReaderに直接渡す。virtual module ID、開発時・ビルド時のライフサイクル、request単位の比較結果とReader共有を維持する。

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

### D2図の差分表示

- 公式D2.jsを採用し、TypeScriptとnpmで完結させる。
- Gitの行差分を基準とし、D2.jsのASTとコンパイル結果を使って対象要素を特定する。
- D2やSVGを解釈する独自パーサーは実装しない。
