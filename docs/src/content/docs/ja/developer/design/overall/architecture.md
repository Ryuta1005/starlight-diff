---
title: アプリケーションアーキテクチャ
description: 製品モジュールとレイヤーの配置、Feature の公開境界と依存方向を定義する。
sidebar:
  order: 1
---

実行順とデータの受け渡しは[全体の処理設計](../processing/)を参照する。

## モジュールの分類と配置

`packages/starlight-diff/src/` 配下の分類は、製品内でそのモジュールが所有する責務で決める。

```d2 pad=20 title="プラグインのモジュール構成"
direction: down

host: "Astro / Starlight"
plugin: "starlight-diff / src" {
  label.near: top-left

  entry: "パッケージ入口"
  integration: "integration/astro"
  features: "features" {
    grid-columns: 2
    comparison: "comparison"
    bodyDiff: "bodyDiff"
    deletedPages: "deletedPages"
    sidebar: "sidebar"
    displayMode: "displayMode"
  }
  domain: "domain/document"
  shared: "shared/markup"
}
host -> plugin.entry: "プラグイン登録"
plugin.entry -> plugin.integration
plugin.integration -> plugin.features: "Feature の公開 API"
plugin.features -> plugin.domain: "文書モデル"
plugin.features -> plugin.shared: "共有の本文処理"
```

図は主要な接続をまとめたもので、個々の直接依存は[モジュール間の依存](#モジュール間の依存)を参照する。

| 分類           | 責務と配置                                                                                                                                                                                       |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `domain/`      | 複数の機能が同じ意味と不変条件で扱う製品概念を所有する。`domain/document/` が文書の識別、変更状態、行範囲のモデルと振る舞いを定義する。詳しくは[ドメインモデル](../document-domain/)を参照する。 |
| `features/`    | 各機能のユースケースと固有の判断・表示を所有する。現行の Feature は[責務と依存方向](#責務と依存方向)を参照する。                                                                                 |
| `shared/`      | 複数の機能が同じ契約で利用する技術処理を所有する。`shared/markup/` が過去の本文の変換と原本座標に関わる処理を提供する。                                                                          |
| `integration/` | フレームワークとの接続、モジュールの組み立て、実行ライフサイクルの管理と境界でのデータ変換を担う。Astro / Starlight との接続は `integration/astro/` に置く。                                     |
| パッケージ入口 | `src/index.ts` が npm パッケージのルート入口となる。公開する入口は `package.json` の `exports` で定義する。                                                                                      |

製品全体の分類と、Feature 内部で処理を分けるレイヤーは独立した設計である。比較対象の照合規則や本文差分のブロック判定など、機能固有のドメインは所有 Feature の `internal/domain/` に置く。各処理の配置を判断するときは[実装規約](../../../rules/implementation-coding/#モジュールとレイヤーの配置)を参照する。

## 責務と依存方向

`integration/astro/plugin.ts` は Composition Root として設定を検証し、Feature API と Astro 接続を組み立てる。`runtime/` は Feature API を使って Reader を組み立て、リクエスト内の結果共有を管理する。`infrastructure/` は Astro / Starlight 固有の接続を担い、その `virtualModules/` がモジュール生成・型契約・JSON の変換と復元を扱う。`runtime/` から `infrastructure/` への直接依存は禁止する。

| Feature                                                   | 入力と責務                                                                  | 出力・提供する入口                                                                                                                                                                                          |
| --------------------------------------------------------- | --------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`comparison`](../../features/comparison/processing/)     | プロジェクト、基準ブランチ、選択条件から原本の変更を判定する。              | `compareDocuments` が詳細な文書と変更状態の一覧を返す。docs ルートの解決と原本パスの正規化も提供する。                                                                                                      |
| [`bodyDiff`](../../features/bodydiff/processing/)         | 詳細な文書変更と位置情報付き HTML を照合し、現在の本文に差分を描画する。    | 元の本文または差分付き本文を描画するコンポーネントの登録先を提供する。                                                                                                                                      |
| [`deletedPages`](../../features/deletedpages/processing/) | 削除された文書と Astro 統合のルート解決を受け取り、旧原本の閲覧を提供する。 | `createDeletedPages` がリンク一覧と指定した一件の取得を提供し、専用ルートは本文・目次または 404 を返す。                                                                                                    |
| [`sidebar`](../../features/sidebar/processing/)           | 現行ルート、変更状態、削除リンクを標準サイドバーと照合する。                | 変更を示す項目と削除グループを加える middleware、および表示用の CSS を提供する。                                                                                                                            |
| [`displayMode`](../../features/displaymode/processing/)   | ルート情報、初期値、保存値、読者の操作からボタンと表示状態を同期する。      | [ヘッダー周辺のコンポーネントの登録先](../../features/displaymode/architecture/)、保存キーの生成、ブラウザー側の初期化を提供する。UI の表示条件と操作は[UI設計](../../features/displaymode/ui/)を参照する。 |

比較は Astro や HTML の型を必要としない。Feature 間の直接 import は[許可表](#モジュール間の依存)に従う。実行時に Astro 統合を通して渡すデータと連携の順序は[全体の処理設計](../processing/#差分表示の流れ)を参照する。

### 本文処理の共有

`shared/markup` の `api/index.ts` は、[本文差分](../../features/bodydiff/processing/)と[削除ページ](../../features/deletedpages/processing/)に次の技術処理を提供する。

- `markdownBody` は原本を文書単位で静的 Markdown として解析する。コードフェンスやリストの文脈を保ち、Sätteri の生 HTML を無効にする。旧原本の MDX は実行しない。
- `removedContent` は旧内容からリンクや入力要素の操作、外部参照を取り除く。リンクは表示内容を残し、画像は代替テキストへ置き換える。旧要素から引き継ぐ属性は、安全な整数値の `ol` の `start` のみとする。削除ページが付ける目次用 ID は[削除ページ設計](../../features/deletedpages/processing/#ページの生成)を参照する。
- `text` は表示テキストを取り出す。本文差分の文言比較と、削除ページの目次で使う。

`lineOffset` は本文差分が使う。Astro が Markdown の本文先頭を詰めて変換するときの行番号のずれを補正し、MDX では補正値をゼロとする。`lineOffset` と `markdownBody` は、共通の前処理で `astro/markdown` の `extractFrontmatter` を使い、 YAML・TOML のメタデータの文字を取り除き、改行を保つ。

## Feature の公開境界と内部構造

`domain/document/`、各 Feature、`shared/markup/` は `api/index.ts` を他モジュールからの入口とし、実装を `internal/` に置く。型参照・再エクスポートにも同じ境界を適用する。Feature が所有する virtual module の型宣言も `api/` に置く。`src/index.ts` は `integration/astro/plugin.ts` に接続する。npm の `exports` は `.` と `./components/DiffToggle.astro` の二つを公開する。ルートからプラグインと型 `StarlightDiffConfig` を提供し、手動配置用の入口は `displayMode` のコンポーネントの実体を直接指す。製品内の `api/` や virtual module はプラグイン内部の接続契約である。

Feature は既存のレイヤーとその責務を維持し、機能に必要なレイヤーだけを置く。製品内の配置を移すときは `api/` と `internal/` の内部構造を保つ。実装は `internal/` 配下の対応するレイヤーに置き、`api/` には公開契約を置く。

| 配置                       | 責務                               | 同一 Feature 内で依存できる他レイヤー             |
| -------------------------- | ---------------------------------- | ------------------------------------------------- |
| `api/`                     | 他モジュールに公開する契約         | presentation、infrastructure、application、domain |
| `internal/domain/`         | Feature 固有のドメインモデルと規則 | なし                                              |
| `internal/application/`    | ユースケースと処理の組み立て       | domain                                            |
| `internal/infrastructure/` | 外部技術との接続と入出力           | application、domain                               |
| `internal/presentation/`   | 表示とユーザーインターフェース     | application、domain                               |

同一レイヤー内の依存も許可する。各モジュールの `internal/` から同じモジュールの `api/` を参照することは禁止する。レイヤーをそろえるための空ディレクトリは追加しない。処理を提供するファイル名は原則として動詞で始め、モデルやデータ構造は名詞で表す。HAST のように処理の中心となる既存表現は必要に応じて使う。

### モジュール間の依存

次の表は `src/` 内の直接参照を許可する契約であり、`.dependency-cruiser.cjs` と対応する。表にないモジュール間の直接参照は、型だけの参照も含めて禁止する。統合層との実行時の接続には、仮想モジュールや注入された関数を使う。`domain/document` は、外部パッケージやフレームワークからも独立する。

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

#### 実装での接続

TypeScript の通常・型 import と再エクスポートに、`.astro` と仮想モジュールの生成コード、Astro への登録を加えて照合すると、表のモジュール間依存が確認できる。`bodyDiff` と `sidebar` が `comparison` を参照するのは、公開 API の原本パス正規化を使うためである。表示状態のように実行時のデータを共有する箇所は[処理設計](../processing/#初期表示とブラウザーでの操作)を参照する。

### Astro の接続とリソース

Astro への登録が必要なコンポーネント、middleware、CSS のパスは所有 Feature の API が提供し、統合層はその値を使用する。Feature の内部パスを統合層で組み立てない。Feature 内で完結する描画補助処理は公開しない。

統合層の `routeData.ts` は `Astro.locals.starlightRoute` を取得し、Starlight ページ外で発生する既知の例外は未取得として扱う。`bodyDiff` と `displayMode` はそれぞれ必要なルート情報の型契約を所有する。削除ページが必要とする ID・URL・ロケールの解決には、`deletedPages` が所有する関数の契約に仮想ルーティングモジュールを適合させる。

実行時は `integration/astro/infrastructure/virtualModules/` が `virtual:starlight-diff/` で始まる以下のモジュールを供給する。`body-route` と `display-route` の型契約はそれぞれ所有 Feature の `api/route.d.ts` に置く。その他の型宣言は必要に応じて供給元の `virtual.d.ts` に置く。

| ID の末尾                              | 主な利用先・用途                                                                              |
| -------------------------------------- | --------------------------------------------------------------------------------------------- |
| `body-route`、`markdown-content`       | `bodyDiff` が本文のルートと元の描画コンポーネントを取得する                                   |
| `display-route`、`original-components` | `displayMode` が表示対象のルートと元のコンポーネントを取得する                                |
| `document-reader`                      | `bodyDiff`、`deletedPages`、`sidebar` が文書や削除ページ、変更状態を取得する                  |
| `documents`、`starlight-routing`       | `document-reader` が比較結果とルーティングを取得する。`sidebar` も `starlight-routing` を使う |
| `config`、`client`                     | 表示切り替えの設定を渡し、ブラウザーから `displayMode` を初期化する                           |

### 依存の自動検証

`npm run check:dependencies` は dependency-cruiser で TypeScript の通常・型 import、再エクスポート、静的文字列の動的 import を検査する。ambient 宣言内の import も検査対象とする。非循環であることを検証した明示許可表と解決済みの依存を照合し、モジュール間の循環を防ぐ。ファイル単位の循環、他モジュールの内部への参照、レイヤー間の依存方向も検査する。同じ検査の入口で、分類直下への実装ファイルの配置、未登録モジュール、レイヤー外の実装ファイルを検出する。正常例と意図的な違反は `npm run test:dependencies` の fixture で確認する。

`.astro` 内の import、生成された virtual module の import、登録 URL、およびこれらを経由する循環は、この依存検査では網羅できない。接続元・接続先と生成コードをソースで照合し、開発サーバーと静的ビルドの E2E で解決と動作を確認する。

## Astro 統合のデータ境界

### ビルド用の比較データ

静的ビルドでは、比較結果を内部 JSON としてサーバー側の仮想モジュールに埋め込む。詳細な文書は `path` と0件または1件の `documentChanges` で表し、変更種別に応じて本文と変更範囲を含める。行範囲の端点は `start` と `end` で表す。別の `documentChangeStatuses` 一覧には `path` と必須の `changeType` だけを保持する。JSON 型とドメインモデルへの復元は `infrastructure/virtualModules/` の境界に置く。復元時には文書と行範囲のドメイン型を構築する。

### Starlight のルート解決

現在のページは `Astro.locals.starlightRoute` の原本を使う。サイドバーには全ルート、削除ページには既定 ID・ロケール・URL の解決が必要になる。公開 API で得られない値は、サーバー用の仮想モジュール内で Astro の `getContentEntryIdAndSlug` と Starlight の routing・slugs・format-path に接続する。互換性はカスタムスラッグ、翻訳、ファイル出力の統合テストで確認する。

## ブラウザーとの境界

ブラウザーには描画したページと、切り替えに必要な初期設定だけを渡す。Git クライアント、比較データ、原本の絶対パスをクライアントへ配布しない。OFF は表示の切り替えなので、公開サイトの HTML から過去の文言を秘匿する機能には使えない。

## 技術構成

Astro・Starlight・Node.js の対応範囲はプラグインの `package.json` の `peerDependencies` と `engines` に従う。図差分の D2 初期保証対象は [001-02](../../../specs/001_content-page/02_diagram-diff/#対応バージョンの保証)に従い、製品統合検証の成功を条件とする。Astro 等の既存サポート範囲を図差分用の代表検証環境だけに狭めない。Astro の標準 Markdown 処理は Sätteri を使う。比較と描画の技術構成は、[比較](../../features/comparison/processing/#取得から結果まで)と[本文差分](../../features/bodydiff/processing/#描画への反映)を参照する。

## [暫定] 図の差分表示

サーバー側の `diagramDiff` は本文中の図の差分判定と差分描画を所有する。今回の実装対象は [001-02](../../../specs/001_content-page/02_diagram-diff/) の D2 とする。`comparison` と Document Reader は既存の文書・Git 変更範囲を提供し、`bodyDiff` は通常図と差分を本文へ配置する。表示状態は既存の `displayMode` を使う。図の判定と差分用 SVG は `diagramDiff` が担当する。

```d2 pad=20 title="図の差分表示を追加する依存関係"
direction: down

astro: "Astro 統合"
normal: "astro-d2"
body: "bodyDiff"
diff: "diagramDiff"
source: "domain/document"
markup: "shared/markup"
engine: "公式 D2.js"

astro -> normal: "通常描画"
astro -> body: "位置付き本文と連携状態"
body -> diff: "公開 API"
diff -> source
diff -> markup
diff -> engine: "必要時のみ"
```

実装時は許可表に `bodyDiff → diagramDiff/api` と `diagramDiff → domain/document, shared/markup` を追加し、依存検査に反映する。`bodyDiff` は `Document`、通常図の位置、統合が確認した依存の情報を公開 API に渡し、図ごとの担当フェンス範囲・配置の根拠、表示指示、必要な SVG、診断を受け取る。担当範囲は差分描画の成否と分けて返し、本文のドメイン判定で使う。npm の公開入口は既存のものを使う。 [Feature の内部構造](../../features/diagramdiff/architecture/)

[文書に属する図のモデル](../document-domain/#diagram-の判別可能な型)も同じ依存方向と文書の受け渡しを使う。

### 通常描画との境界

通常図の生成とそのエラーはサイトの `astro-d2` が所有する。Astro 統合は Git 比較が有効なサイトで [`astro:config:done`](https://docs.astro.build/en/reference/integrations-reference/#astroconfigdone) の `config.integrations` から `astro-d2` の登録名を確認し、[自動連携](../../../specs/004_plugin-configuration/#fr-004d2図差分の自動連携)の候補とする。登録名は描画経路やパッケージ実体の証明に使わない。通常側の描画設定は取得せず、SVG から推定しない。通常図は変更せず、差分用の SVG はサーバーで追加する。 [Astro で呼び出す位置](../processing/#暫定-図差分の実行位置)

### 依存関係と配信

`@d2lang/d2` は npm の省略可能な peer 依存（`^0.5.2`）とし、差分側で必要になった時点でサーバーから遅延ロードする。[初期保証](../../../specs/001_content-page/02_diagram-diff/#対応バージョンの保証)と npm の許容範囲は区別する。通常・差分双方の実解決版と通常側の D2.js 描画は、導入時と CI で確認する。

自動連携では、Astro 統合がサイトから標準 Node 解決で得られる公開 `astro-d2/package.json` を起点に、その直接依存 `@d2lang/d2` の版を確認する。`diagramDiff` はこの情報を使い、差分側で実際にロードした版と、同じ解決条件で通常側を確認できる範囲で照合する。依存宣言やサイト直下の解決版は通常側が使用した版の根拠にしない。パッケージの存在で CLI・D2.js・描画済み画像の再利用を判別せず、独自の解決や保証外構成の全検出のために依存ツリーを走査しない。確認できる非対応や差分側の依存不足は通常図と本文差分を保って診断する。許容範囲内の未検証パッチであることだけでは無効にせず、未確認構成は保証済みと扱わない。D2 非利用サイトに D2.js の導入や初期化を要求しない。描画インスタンスは通常側と差分側で各々管理する。 [代表検証環境と更新時確認](https://github.com/Ryuta1005/starlight-diff/blob/main/specs/013-d2-diff-display/research/d2-version-support-proposal.md)

ページには描画済みの本文・図と表示切替に必要なものを渡す。D2.js のエンジン、WASM、Worker、原本と比較結果はサーバー境界に置く。追加依存の採用版を確定するときは、配布サイズ、ライセンス通知、WASM 内の依存を確認する。 [省略可能な peer 依存](https://docs.npmjs.com/cli/v11/configuring-npm/package-json/#peerdependenciesmeta) · [依存と配布の調査](https://github.com/Ryuta1005/starlight-diff/blob/45e113f8ea243950d7dd2aafe38ed52c37418e21/specs/013-d2-diff-display/research/d2-diff-node-integration.md#現在の依存と重複)
