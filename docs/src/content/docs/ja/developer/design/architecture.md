---
title: 全体アーキテクチャ
description: 構成要素の責務と依存方向、ビルド時・開発時・ブラウザーの処理の流れを定義する。
sidebar:
  order: 1
---

## 実行コマンドと差分表示の流れ

### 起動とページ描画

```d2 pad=20 title="開発・ビルドの開始から Git 比較とページ描画まで"
direction: down

dev: "開発サーバーの起動" {
  command: "開発コマンド\nastro dev を実行"
}

build: "ビルドの開始" {
  command: "ビルドコマンド\nastro build を実行"
}

compare: "Git 比較" {
  read: "文書の取得\n基準ブランチと作業ツリーから文書を読む"
  changes: "差分の計算\n変更箇所と変更ページを特定する"
  read -> changes: "原本パスと比較前後の文書"
}

render: "ページの描画" {
  body: "本文の目印付け\n差分箇所にタグとクラスを付ける"
  sidebar: "サイドバーの目印付け\nリンクに変更種別の属性を付ける"
  css: "差分の装飾\nブラウザーが共通 CSS を適用する" {
    style: { fill: "#ede9fe"; stroke: "#7c3aed"; font-color: "#4c1d95" }
  }
  body -> css: "差分用のタグ・クラス付き本文 HTML"
  sidebar -> css: "data-starlight-diff 付きリンク HTML"
}

dev.command -> compare.read: "ページを開く・再読み込みする"
build.command -> compare.read: "Astro のビルド開始フック\nastro:build:start"
compare.changes -> render.body: "文書ごとの本文差分\n仮想モジュール diffs"
compare.changes -> render.sidebar: "ページの変更一覧\n仮想モジュール file-changes"
```

Git 比較の処理は共通。開発時はページの要求に応じて、表示する文書の本文差分と、サイドバー用の全体の変更一覧を必要に応じて取得する。ビルド時は全体を一度比較し、各ページの生成に結果を使う。初期表示が OFF でも、比較のタイミングは同じ。

### 本文・サイドバーの表示切り替え

```d2 pad=20 title="差分表示の準備と切り替え"
direction: down

classes: {
  browser: { style: { fill: "#ede9fe"; stroke: "#7c3aed"; font-color: "#4c1d95" } }
}

prepare: "押下前" {
  mark: "ページ描画\n本文の差分箇所と変更ページのリンクに目印を付ける"
  init: "ページ読み込み\nブラウザーが初期の表示モードを反映する" { class: browser }
  mark -> init: "差分の目印付き HTML"
}

switch: "押下後" {
  class: browser
  mode: "表示モードの変更\nブラウザーが ON／OFF を切り替える"
  update: "表示の更新\nページ描画時の目印を使い、本文の差分表示と\nサイドバーの絞り込みを切り替える"
  mode -> update: "切り替え後の表示モード（ON／OFF）\n画面を同期する syncPage() に渡す"
}

prepare.init -> switch.mode: "ヘッダーの差分ボタンを押す"
```

ページ描画時の目印は、本文の `data-starlight-diff-toggle` とサイドバーのリンクの `data-starlight-diff`。ページを読み込んだときは、保存済みの表示モードがあればそれを使い、なければプラグイン設定の既定値を使う。

プラグイン全体の構成と、部品間で渡すデータを扱う。個々の処理は次の設計書で定義する。

| 知りたいこと                           | 設計書                                             | 対応する仕様                                               |
| -------------------------------------- | -------------------------------------------------- | ---------------------------------------------------------- |
| 何と何を比較し、どう分類するか         | [Git比較と変更データ](../git-comparison/)          | [ドキュメントの比較](../../specs/005_document-comparison/) |
| 変更を本文のどこに、どう表示するか     | [本文差分の生成と描画](../line-diff-display/)      | [コンテンツページ](../../specs/001_content-page/)          |
| 変更ページと削除ページをどうたどるか   | [サイドバーと削除ページ](../sidebar-diff-display/) | [サイドバー](../../specs/002_sidebar/)                     |
| ON／OFF をどう保持し、画面へ反映するか | [表示モードの切り替え](../display-mode-switch/)    | [切り替え表示](../../specs/003_display-mode-switch/)       |
| 設定をどう検証し、登録するか           | [このページのプラグイン設定](#プラグイン設定)      | [プラグイン設定](../../specs/004_plugin-configuration/)    |

## 図の読み方

設計書の図では、色と形を次の意味で使う。

| 表現 | 意味                 | 表現   | 意味                             |
| ---- | -------------------- | ------ | -------------------------------- |
| 緑   | 追加                 | 円筒   | 保存されたデータ                 |
| 黄   | 修正                 | ひし形 | 判定                             |
| 赤   | 削除、エラー         | 灰     | 対象外・変更なし・OFF            |
| 紫   | ブラウザーで動く処理 | 破線   | 線は応答、枠は非表示またはエラー |

## システム構成

Git を読むのはサーバー側だけで、ブラウザーは描画済みの結果を見せ分ける。

```d2 pad=20 title="Git リポジトリ、サーバー側、ブラウザーの3領域と、その間で渡すデータ"
direction: down

classes: {
  browser: { style: { fill: "#ede9fe"; stroke: "#7c3aed"; font-color: "#4c1d95" } }
}

repo: "Git リポジトリ" {
  base: "基準ブランチ" { shape: cylinder }
  worktree: "作業ツリー" { shape: cylinder }
}

server: "サーバー側" {
  label.near: top-left
  prepare: "Git比較・変更データの準備"
  virtual: "仮想モジュール"
  body: "本文の描画"
  sidebar: "サイドバーの装飾"
  deleted: "削除ページの描画"

  prepare -> virtual
  virtual -> body: "本文差分"
  virtual -> sidebar: "変更一覧"
  virtual -> deleted: "削除本文の構文木とメタデータ"
}

browser: "ブラウザー" {
  label.near: bottom-center
  toggle: "表示モード制御" { class: browser }
  storage: "localStorage" { shape: cylinder }
  toggle <-> storage: "on / off"
}

repo.base -> server.prepare: "blob"
repo.worktree -> server.prepare: "原本"
server.body -> browser.toggle: "差分付き HTML"
server.sidebar -> browser.toggle: "変更状態の属性"
```

### 責務と依存方向

依存図の矢印は、利用する側から利用される側へ向く。開発時とビルド時にどの順で処理するかは、[ビルド時と開発時の流れ](#ビルド時と開発時の流れ)を参照する。

#### モジュール間の依存

`src/` の公開入口と各ディレクトリの責務を示す。`integration/astro/` は表示部品を登録し、表示側は連携層が用意した仮想モジュールやルート情報を使う。`presentation/ui/` は表示要素の構造を定義し、本文差分の要素と目印を `body-diff/` に置く。`markup/` は Markdown 原本を構文木へ変換し、frontmatter を読み取る。比較と描画は構文木の照合キーを共有する。[本文差分の設計](../line-diff-display/)を参照。

```d2 pad=20 title="公開入口と各モジュールの依存"
direction: down

entry: "index.ts\nプラグインと設定型を公開"
astro: "integration/astro/\n設定・登録・比較の呼び出し"
compare: "comparison/\n原本の取得と差分の計算"
starlight: "presentation/starlight/\n本文・サイドバー・削除ページの描画"
browser: "presentation/browser/\n描画後の表示切り替え" {
  style: { fill: "#ede9fe"; stroke: "#7c3aed"; font-color: "#4c1d95" }
}
bodyMarkup: "presentation/ui/body-diff/\n本文差分の要素と目印の定義"
markup: "markup/\nMarkdown 解析とブロックの照合"

entry -> astro: "公開 API"
astro -> compare: "比較の実装を接続"
astro -> starlight: "表示部品を登録"
starlight -> astro: "仮想モジュールとルート情報"
astro -> browser: "起動と保存キーの生成"
starlight -> compare: "差分の型と原本パスの正規化"
starlight -> bodyMarkup: "要素定義から HTML を組み立てる"
browser -> bodyMarkup: "markup.ts のみを参照"
compare -> markup: "解析と照合キー"
astro -> markup: "選ばれた削除原本の解析"
starlight -> markup: "構文木の照合キーとテキスト"
```

#### 比較・描画の主要ファイル間の依存

`compare-documents.ts` が `prepareDiffs()` に Git と Markdown の実装を渡す。`prepareDiffs()` と各実装は同じ `application/ports/` の契約型を参照する。`MarkdownReader` が返す `SourceBlock` と、描画側が受け取る `BodyDiff` は `plan-body-diff.ts` が定義する。

```d2 pad=20 layout=elk title="比較の契約、共有処理、描画の主要な依存"
direction: down

connect: "integration/astro/\ncompare-documents.ts"
prepare: "comparison/application/\nprepare-diffs.ts"
git: "comparison/infrastructure/git/\ngit-source-adapter.ts"
markdown: "comparison/infrastructure/markdown/\nmarkdown-reader.ts"
ports: "comparison/application/ports/\nChangedSourceReader・MarkdownReader"
plan: "comparison/domain/\nplan-body-diff.ts"
body: "presentation/starlight/\nrender-body-diff.ts"
deletedPage: "presentation/starlight/\nDeletedPage.astro"
deleted: "presentation/starlight/\nrender-deleted-body.ts"
archive: "integration/astro/\nfile-changes.ts"
parser: "markup/\n本文と frontmatter の解析"
signature: "markup/\nblock-signature.ts"

connect -> prepare: "実装を渡す"
connect -> git
connect -> markdown
prepare -> ports
git -> ports: "実装"
markdown -> ports: "実装"
ports -> plan: "SourceBlock 型"
prepare -> plan
body -> plan: "BodyDiff 型"
body -> deleted: "本文の削除箇所"
markdown -> parser
markdown -> signature
body -> signature
deletedPage -> archive: "仮想モジュール経由で構文木を受け取る"
deletedPage -> deleted: "構文木を渡す"
archive -> parser: "一致する削除原本だけを読む"
deleted -> signature
```

#### ブラウザーでの表示切り替え

ブラウザーの表示切り替えは `presentation/browser/` に置く。押下前と押下後は同じ `syncPage()` を使い、本文とサイドバーに付けた目印をもとに表示を更新する。

```d2 pad=20 title="ボタンの押下前と押下後に表示を更新する流れ"
direction: down

classes: {
  browser: { style: { fill: "#ede9fe"; stroke: "#7c3aed"; font-color: "#4c1d95" } }
}

before: "押下前" {
  init: "toggle-controller.ts\n保存済みの状態または既定値を反映する" { class: browser }
}

after: "押下後" {
  toggle: "toggle-controller.ts\nON／OFF を反転して保存する" { class: browser }
}

display: "toggle-controller.ts · syncPage()\n表示モードを画面全体に反映する" { class: browser }
body: "toggle-body.ts\n本文の差分要素を出し入れする" { class: browser }
state: "toggle-state.ts\n保存済みの ON／OFF を読み書きする" { class: browser }

before.init -> display: "初期表示モード"
before.init -> state: "保存済みの表示モードを読む"
after.toggle -> display: "切り替え後の表示モード"
after.toggle -> state: "切り替え後の表示モードを保存する"
display -> body: "本文 DOM と表示モード"
```

| モジュール                              | 所有する判断                               | 持たない責務           |
| --------------------------------------- | ------------------------------------------ | ---------------------- |
| `plugin.ts`                             | 設定の検証、比較の有効／無効、部品の登録   | 差分の計算             |
| `virtual-modules.ts`                    | 開発時とビルド時のデータの渡し方           | 変更種別の判定         |
| `compare-documents.ts`                  | 比較に使う Git と Markdown の実装の選択    | 比較範囲の決定         |
| `git-source-adapter.ts`                 | 比較基準の確定、対象原本、内容が変わったか | Markdown の解釈        |
| `simple-git-client.ts`                  | クライアント生成、終了エラーの扱い         | 比較対象の選定         |
| `prepare-diffs.ts`                      | 本文差分の要否、変更一覧と削除ページの情報 | Git コマンドの呼び出し |
| `document-change.ts`                    | 追加・修正・削除の分類                     | 原本の取得             |
| `plan-body-diff.ts`                     | 変更行とブロックの対応付け                 | HTML の描画            |
| `render-body-diff.ts`                   | 描画済み HTML に付ける差分の目印           | 原本の比較             |
| `sidebar.ts`・`sidebar-groups.ts`       | 項目への状態付与、削除項目の配置           | 変更種別の判定         |
| `toggle-controller.ts` と `toggle-*.ts` | 表示状態、保存、本文 DOM の可逆操作        | 比較、Markdown の解析  |
| `Header.astro`・`ThemeSelect.astro`     | 切り替えボタンの配置                       | 状態の所有             |

## プラグイン設定

公開設定の名前・型・既定値は[プラグイン設定の仕様](../../specs/004_plugin-configuration/#設定項目)を正本とし、ここでは検証と登録を扱う。登録を分けるのは `baseBranch` の有無だけで、`defaultVisible` は登録に影響しない。

```d2 pad=20 title="baseBranch の有無による登録内容の分岐"
direction: down

classes: {
  skip: { style: { fill: "#f3f4f6"; stroke: "#6b7280"; font-color: "#374151" } }
  error: { style: { fill: "#fee2e2"; stroke: "#dc2626"; font-color: "#7f1d1d"; stroke-dash: 4 } }
}

options: "starlightDiff(options)"
visible: "defaultVisible は\nboolean か省略？" { shape: diamond }
invalid: "TypeError" { class: error }
base: "baseBranch が\nある？" { shape: diamond }
off: "比較無効\n内部設定だけを供給" { class: skip }
on: "比較有効\n比較・表示・切り替えを登録"

options -> visible
visible -> invalid: "いいえ"
visible -> base: "はい"
base -> off: "なし"
base -> on: "あり"
```

| 登録するもの                                              | 比較有効                         | 比較無効         |
| --------------------------------------------------------- | -------------------------------- | ---------------- |
| 内部設定の仮想モジュール                                  | 初期表示・Astro `base`・保存キー | 無効の判別値だけ |
| その他の仮想モジュール                                    | ○                                | —                |
| `Header`・`ThemeSelect`・`MarkdownContent` のラッパー     | ○                                | —                |
| サイドバー middleware                                     | `addRouteMiddleware` がある場合  | —                |
| サイドバー専用 CSS                                        | ○                                | —                |
| 削除ページのルート `/[...locale]/diff/deleted/[id]`       | `addRouteMiddleware` がある場合  | —                |
| 初期状態の設定（`head-inline`）と制御スクリプト（`page`） | ○                                | —                |

- 空文字列や空白だけの `baseBranch` は「指定あり」として登録し、比較の開始時に設定エラーとする。
- 比較無効でも内部設定を供給するため、手動で組み込んだ `DiffToggle.astro` の import は解決され、ボタンは描画されない。

### Starlight のルート解決

現行ページには Starlight が確定したルート ID と描画原本がある。現在のページは `Astro.locals.starlightRoute` を、サイドバーのリンク先は Starlight のルート一覧を参照する。削除原本のエントリーは現行のコレクションにないので、[基準側のデータからエントリー ID を求め](../sidebar-diff-display/#削除原本の元の-url)、Starlight にロケール解決と URL の整形を委ねる。比較処理は原本パスと内容を所有し、フレームワークのルート情報はサーバー側の連携で扱う。

現在ページのデータと middleware の登録には公開の `@astrojs/starlight/route-data` を使う。ルート一覧、ID に対するロケール解決、URL の整形はこの公開口には含まれない。これらをサーバー専用の Vite モジュール一つで公開済みのパッケージ入口から同一インストール内の実装に解決する。利用側に渡す値はルートの URL・原本パスと、削除原本のロケール・URL の生成結果に絞る。Starlight の内部実装の参照は、`utils/routing/index.js` の `routes`、`utils/slugs.js` の `slugToLocaleData` と `slugToPathname`、`utils/format-path.js` の `formatPath` に限定する。これらは Starlight の確定済み設定を参照するため、Astro の `i18n` から導出されるロケールも利用できる。

削除前の既定 ID の復元にも同じサーバーモジュールを使う。公開されている `astro/package.json` を起点に、その Astro インストールの `dist/content/utils.js` にある非公開の `getContentEntryIdAndSlug` に解決する。Astro のルート URL を共通の基準ディレクトリとして、原本の相対パスをファイル URL に変換する。このファイル URL は削除原本の相対パスから組み立てる。対応下限とリポジトリで使う Astro のバージョンで、この参照と削除ページのリンクを検証する。

描画時の Starlight ルート取得は `integration/astro/route-data.ts` が扱う。削除原本へのルート情報の付与と、ID・ロケールで選んだ原本の構文木の取得は `integration/astro/file-changes.ts` が扱う。URL・ロケールの解決関数は `file-changes` 仮想モジュールから渡す。ビルド時は比較済みのスナップショットから索引を一度作る。

Starlight の公開 API で同じ値を取得できるようになった場合は、連携部分で移行する。対応バージョンに対する開発・静的ビルドの統合テストで、この内部契約が変わった場合に検出する。比較を登録した構成で必要な内部参照を読み込めない場合は、参照先が分かるエラーとして扱う。ブラウザー向けモジュールの入力は既存の表示設定と DOM 属性に限る。

### 仮想モジュール

差分データ、内部設定、元コンポーネントの参照は `virtual:starlight-diff/` 配下の仮想モジュールで渡す。

| 名前                  | 内容                                       | ビルド時                                     | 開発時                                             | 利用者                              |
| --------------------- | ------------------------------------------ | -------------------------------------------- | -------------------------------------------------- | ----------------------------------- |
| `diffs`               | 原本パスごとの本文差分                     | 計算済みの値                                 | 原本1件を比較する関数                              | `MarkdownContent.astro`             |
| `file-changes`        | 変更一覧、削除ページの構文木、自動生成設定 | 変換済み一覧と選択した構文木を返す非同期関数 | 全原本を再比較して一覧または構文木を返す非同期関数 | `sidebar.ts`・`DeletedPage.astro`   |
| `config`              | 内部設定                                   | 固定値                                       | 固定値                                             | `DiffToggle.astro`・`client`        |
| `original-components` | 登録時点の `Header`・`ThemeSelect`         | 再エクスポート                               | 再エクスポート                                     | `Header.astro`・`ThemeSelect.astro` |
| `markdown-content`    | 登録時点の `MarkdownContent`               | 再エクスポート                               | 再エクスポート                                     | `MarkdownContent.astro`             |
| `client`              | 制御スクリプトの起動                       | 内部設定を渡して起動するコード               | 同左                                               | `page` スクリプト                   |

`file-changes` の変更一覧取得関数はデフォルトエクスポート、`autogeneratedSections` と削除ページ取得関数 `getDeletedPage` は名前付きエクスポートとする。ルートと原本の対応はサーバー側で解決する。

## ビルド時と開発時の流れ

同じ `prepareDiffs()` を使い、呼び出すタイミングと範囲だけを変える。

### ビルド時

```d2 pad=20 title="ビルド時は開始時に全原本を一度比較し、各ページで結果を再利用する"
shape: sequence_diagram

astro: "Astro"
plugin: "プラグイン"
prepare: "prepareDiffs()"
pages: "各ページ"

astro -> plugin: "config:setup（部品を登録）"
astro -> plugin: "astro:config:done（最終設定）"
astro -> plugin: "astro:build:start"
plugin -> prepare: "全原本を比較"
prepare -> plugin: "本文差分 + 変更一覧"
astro -> pages: "ページを描画"
pages -> plugin: "仮想モジュールを読む"
plugin -> pages: "本文差分の値、変更一覧の取得関数" { style.stroke-dash: 4 }
```

### 開発時

```d2 pad=20 title="開発時にサイドバー付きの通常文書を要求する場合"
shape: sequence_diagram

reader: "ブラウザー"
sidebar: "サイドバー\nmiddleware"
body: "本文"
prepare: "prepareDiffs()"

reader -> sidebar: "ページを要求"
sidebar -> prepare: "全原本・変更一覧だけ"
prepare -> sidebar: "追加・修正・削除" { style.stroke-dash: 4 }
sidebar -> body: "ページを描画"
body -> prepare: "この原本1件だけ"
prepare -> body: "本文差分" { style.stroke-dash: 4 }
body -> reader: "HTML" { style.stroke-dash: 4 }
```

| 観点               | ビルド時                     | 開発時                             |
| ------------------ | ---------------------------- | ---------------------------------- |
| 比較するタイミング | `astro:build:start` で1回    | 本文差分・変更一覧が要求されたとき |
| 本文差分の範囲     | 全原本                       | 表示する原本1件                    |
| 変更一覧の範囲     | 全原本（本文差分と同じ結果） | 全原本（本文の解析は省略）         |
| 結果の保持         | ビルド中は同じ結果を使う     | 要求間で保持しない                 |
| 編集・基準の更新   | 次のビルドで反映             | 再読み込みで反映                   |
| 比較の失敗         | ビルドを失敗させる           | その要求のエラーとして伝播する     |

開発時は、サイドバーのあるページで変更一覧を取得する。削除ページの取得時も再比較し、一致する原本だけを解析する。本文用の比較は、描画する `docs` エントリーとコレクションの原本パスが一致するときに行う。

## ブラウザーとの境界

| ブラウザーへ渡す                             | 渡さない                           |
| -------------------------------------------- | ---------------------------------- |
| 描画済みの本文と差分の目印                   | 比較前後の原本ファイル             |
| サイドバー項目の変更状態                     | ローカルの絶対パス                 |
| 比較の有無、初期表示、Astro `base`、保存キー | 比較ブランチ名、Git を呼び出す処理 |

切り替え時に、ネットワーク要求・Git 比較・Markdown の再解析は行わない。

## 技術構成

| 分類            | 採用                             | 用途                                |
| --------------- | -------------------------------- | ----------------------------------- |
| 言語・UI        | TypeScript、Astro コンポーネント | 実装（`packages/starlight-diff`）   |
| Git             | simple-git                       | ローカルの Git コマンドの呼び出し   |
| パターン照合    | picomatch                        | `docsPattern` の判定                |
| 差分            | jsdiff                           | 行・ブロック・単語の比較            |
| Markdown / HTML | mdast-util・hast-util            | 構造と行範囲の取得、HTML の組み替え |
| ブラウザー      | 標準の DOM と `localStorage`     | 切り替えと選択の保存                |

| 実行環境  | 対応範囲          | ワークスペースの検証版 |
| --------- | ----------------- | ---------------------- |
| Astro     | `>=7.4.14 <8.0.0` | 7.5.2                  |
| Starlight | `^0.43.4`         | 0.43.4                 |
| Node.js   | `>=22.23.4`       | 24                     |

Astro の下限は、次の脆弱性の修正前の版を含めないために設ける：[GHSA-r3h5-4585-7x3w](https://github.com/withastro/astro/security/advisories/GHSA-r3h5-4585-7x3w)、[GHSA-mh32-jxcr-mh9f](https://github.com/withastro/astro/security/advisories/GHSA-mh32-jxcr-mh9f)、[GHSA-r7x2-725f-h4m9](https://github.com/withastro/astro/security/advisories/GHSA-r7x2-725f-h4m9)、[GHSA-3285-4h5r-3q5x](https://github.com/withastro/astro/security/advisories/GHSA-3285-4h5r-3q5x)。旧版のルートデータ取得の分岐は実装に残すが、対応範囲外の版の互換性は保証しない。

## 設計判断

| 判断                             | 理由                                                     | 行わないこと                                   |
| -------------------------------- | -------------------------------------------------------- | ---------------------------------------------- |
| 比較結果を仮想モジュールで渡す   | 表示側が Git や比較条件を知らずに済む                    | 各コンポーネントから Git を呼び出す            |
| 開発時は要求ごとに比較する       | 再起動せずに編集と基準の更新を反映できる                 | 結果のキャッシュ、独自のファイル監視           |
| 登録時点の元コンポーネントを包む | 既存の上書きと標準機能を保てる                           | Starlight のコンポーネントを複製して差し替える |
| 初期表示が OFF でも比較する      | 切り替え時に比較せず ON にでき、失敗時の扱いも変わらない | OFF のときに比較を省く                         |
