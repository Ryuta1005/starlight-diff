---
title: 行単位の差分表示の設計
description: Git の比較基準、Starlight の原本ファイルとの対応、本文内の差分表示を定義する。
---

[行単位の差分表示の仕様](/ja/specs/line-diff-display/)に対応する。比較後の内容は同仕様の FR-001 に従って、開発サーバーでの表示時またはビルド時の作業ツリーから取得する。Git の変更行を Starlight の本文の要素に対応づける。

## 技術構成

- 実装は `packages/starlight-diff` に置く。TypeScript、Astro、Starlight とローカルの Git コマンドを使う。ワークスペースの検証基準は Astro 7.4.13、Starlight 0.43.2、Node.js 24。既存の Astro と Starlight の peer dependency 宣言は維持し、旧バージョンのルートデータの渡し方にも対応する。
- Git コマンドの呼び出しに simple-git を使う。変更行の比較と段落内の置き換えには jsdiff を使う。Markdown の構造と原本内の行範囲を mdast-util で取得し、Starlight がレンダリングした本文に対応づける。
- 本文差分と追加・削除ファイルの情報を生成し、Vite 仮想モジュール経由で本文コンポーネントとサイドバー middleware に渡す。ビルド時は事前計算し、開発時はページまたはサイドバー要求時に取得する。
- 対象範囲はローカルの `docs` コレクションが使う Markdown 系のテキスト原本。規模と実行時間に数値目標は設けない。対象ディレクトリに Git の列挙を絞り、同一パスを一度だけ比較する。

## プラグイン設定

公開設定の名前・型・指定可能な値・既定値・設定同士の関係は[プラグイン設定の仕様](../specs/plugin-configuration.md#設定項目)を正本とする。この節では内部の検証と登録方法を扱う。

`starlightDiff(options)` は `defaultVisible` の型を検証し、[初期表示の仕様](../specs/plugin-configuration.md#本文内差分の初期表示)に従って値を正規化する。初期表示の値を比較処理の登録判定に使わない。ブランチ指定時は完全一致のローカル参照を検証し、原本の列挙には `docsDir` と `docsPattern` を渡す。

Starlight に差分プラグインを設定した場合、比較の有無にかかわらず、比較処理とは独立して内部設定モジュール `virtual:starlight-diff/config` を Vite に供給する。`baseBranch` 未設定時は比較無効の判別値だけを供給し、Header／ThemeSelect のラッパー・比較用 integration・切り替えスクリプト（初期化と操作制御）を登録しない。比較有効時だけ表示設定を供給し、比較と切り替えを組み込む。

ビルド時は、無効な設定、リポジトリやブランチの解決失敗、対象原本・blob の読み取り失敗、本文差分の計算失敗を例外として伝播する。指定ブランチ名と失敗した処理をエラーに含め、ファイル比較の失敗には対象パスも含める。

## 比較基準の確定と作業ツリーの取得

1. 最終的な Astro の `config.root` から Git の作業ツリールートを取得する。設定値から `refs/heads/<baseBranch>` を組み立て、`git show-ref --verify --hash` で完全一致の参照を一度解決し、コミットとして検証する。同じサイトの比較ではこのコミット ID を使う。
2. [原本のディレクトリと対象パターンの設定仕様](../specs/plugin-configuration.md#原本のディレクトリと対象パターン)に従い、作業ツリーと基準コミットの両方の原本を `docsDir` と `docsPattern` で絞る。`docsDir` を省略した場合の既定値は `config.srcDir/content/docs/` とする。`git ls-files --cached --others --exclude-standard -z` の結果と基準コミットにある原本パスを突き合わせる。追跡済みファイルには Git の通常の扱いを適用し、未追跡ファイルは `.gitignore` など Git 標準の除外設定に従う。基準コミットにあり作業ツリーから消えた原本を削除ページの対象にする。リポジトリ外のパスとバイナリは対象外。
3. 固定したコミットの `git ls-tree -r -z` から、リポジトリ相対の同一パスにある通常ファイルの blob を取得する。名前をパス区切りや引用符として解釈し直さず、基準の blob と現行ファイルをバイト列として読む。比較基準に同じパスの原本がなければ新規ページとして扱う。
4. 前後のバイト列が同一なら処理を省く。バイナリの判定は、Git と同様に先頭8,000バイトに NUL が含まれるかで行う。変更のあるテキスト原本は UTF-8 として読み、メモリ上で比較する。
5. Git コマンドの起動失敗と異常終了はビルドに伝播する。作業ツリー、インデックス、参照は書き換えない。

## Astro と Starlight への組み込み

`astro:config:done` で最終設定を受け取り、`astro:build:start` で本文差分と追加・削除ファイルの情報をまとめて作る。Starlight の `MarkdownContent` を拡張し、元のコンポーネントとスロットを通して本文を表示する。開発サーバーでは、仮想モジュールから取得した関数をページ描画時に呼び出し、そのページの原本だけを比較する。これにより、編集した原本と最新の比較基準を再起動なしで確認できる。

現行のルートデータまたは従来の `Astro.props.entry` から `docs` エントリーを取得し、コレクションの原本パスと照合する。翻訳フォールバックは実際に描画するエントリーの原本を使う。通常の Markdown 本文を持たない合成ページと404は差分表示の対象外とする。

## 追加・削除ファイルのサイドメニュー

Starlight のルートミドルウェアで、現行の `docs` コレクションと原本パスを照合し、追加されたページのサイドメニュー項目に緑文字と `+` を適用する。削除されたページのリンクには赤文字と `−` を適用し、元のリンクがあればその位置を使う。リンクが消えている場合は、原本のフォルダーに最も近い既存の階層にリンクを補う。削除ページの見出しとリンクのラベルには基準ブランチの frontmatter にある `title` を使う。取得できない場合は、既存リンクのラベルまたは原本パスを使う。

削除ページは `/diff/deleted/` 配下（言語ディレクトリがある場合はその配下）に生成する。基準コミットの Markdown を既存のパーサーで静的に描画し、本文の見出しに目次から参照する ID を割り当てる。過去のリンクと画像は本文中のテキストとして表示する。ビルド時は本文差分と同じ比較結果を使う。開発時はメニューを描画する際にファイルの追加・削除を調べる。

## 現行実装の処理フロー

図はデータ生成と表示の2段階に分けている。ビルド時は本文差分とファイル変更をまとめて事前計算する。開発時は本文差分をページ単位で、ファイル変更一覧をサイドバー要求時に取得する。追加・削除ファイルは本文差分とは別の表示経路を通る。

```d2
direction: down

plugin: "starlightDiff({ baseBranch })"
setup: "Starlight config:setup"
disabled: "比較機能を使わない"
install: "baseBranch が指定されている場合\nMarkdownContent を差し替え\nroute middleware と Integration を登録"
integration: "Astro config:setup\n仮想モジュールと削除ページ route を登録"
configDone: "Astro config:done\n最終 root / srcDir を保持"
mode: "実行モード"
build: "Build\nastro:build:start"
devBody: "Dev: 本文表示時\nprepareDiffs({ sourcePath })"
devFiles: "Dev: sidebar middleware\nprepareDiffs({ filesOnly: true })"
full: "Build: 全対象 / Dev: sourcePath 一件\n本文差分を生成"
filesOnly: "変更一覧だけを prepareDiffs()\n変更本文の解析を省略"
validate: "baseBranch を検証\nローカルブランチを commit ID に固定"
enumerate: "docsDir / docsPattern に従い\n作業ツリーと基準コミットの原本を絞り、パスを統合"
read: "作業ツリーの原本と\n基準 commit の blob を読み込む"
classify: "ファイルの状態を分類"
ignored: "同一内容・バイナリ等\n差分対象外"
added: "追加ファイル\nfiles.added に記録"
modified: "変更ファイル"
deleted: "削除ファイル\n旧 Markdown を files.deleted に保存"
bodyPlan: "planBodyDiff()\n行差分と Markdown ブロックを照合"
newBody: "新規ページ: 全本文を追加扱い\n既存ページ: 追加・削除・段落／リスト編集"
result: "prepareDiffs() の結果\ndiffs map + files.added / files.deleted"

plugin -> setup
setup -> disabled: "baseBranch なし"
setup -> install: "baseBranch あり"
install -> integration -> configDone -> mode
mode -> build
mode -> devBody
mode -> devFiles
build -> full
devBody -> full
devFiles -> filesOnly
full -> validate
filesOnly -> validate
validate -> enumerate -> read -> classify
classify -> ignored: "同一 / binary"
classify -> added: "基準にない"
classify -> modified: "前後に存在"
classify -> deleted: "作業ツリーにない"
added -> bodyPlan: "filesOnly でない場合"
modified -> bodyPlan: "filesOnly でない場合"
bodyPlan -> newBody -> result
added -> result: "files.added"
deleted -> result
```

```d2
direction: down

diffSource: "virtual:starlight-diff/diffs\nbuild: 差分 map / dev: sourcePath getter"
markdown: "差し替え後の MarkdownContent"
entry: "現在の route / props から docs entry を取得\n原本パスと entry.filePath を照合"
slot: "Starlight の現在の本文 HTML"
renderDiff: "renderBodyDiff()\n新規ページ全体、またはブロック／インライン差分を表示"
normal: "差分なし・対象外\n通常の Starlight 本文を表示"
filesSource: "virtual:starlight-diff/file-changes\nbuild: 事前計算値 / dev: filesOnly getter"
middleware: "sidebar route middleware\nhasSidebar のページで変更一覧を取得"
addedLinks: "既存の追加ページ項目\n緑文字と +"
deletedLinks: "元の階層に削除ページへのリンク\n赤文字と −"
deletedRoute: "注入された diff/deleted/[id] route\n旧 Markdown を取得"
deletedRender: "renderDeletedMarkdown()\nリンク・画像などを安全な静的内容に変換"
deletedPage: "削除ページとして表示"

diffSource -> markdown -> entry
entry -> slot: "差分あり"
slot -> renderDiff
entry -> normal: "差分なし / docs 以外"
filesSource -> middleware
middleware -> addedLinks: "追加あり"
middleware -> deletedLinks: "削除あり"
addedLinks -> markdown: "追加ページを開く"
deletedLinks -> deletedRoute -> deletedRender -> deletedPage
```

## 行データと表示

jsdiff の行比較から連続した変更行の範囲を得る。差分取得時に読んだ原本を Markdown として解析し、ブロック単位で追加・削除を判定する。前後双方にブロックがある変更では、原本内の行範囲を変更行と照合する。frontmatter は行番号を維持して取り除く。レンダリング済み本文のブロックを要素の種類・テキスト・出現順で対応づけ、見出しリンクや構文強調を含む現在の HTML を再利用する。

連続した追加ブロックをまとめて左の緑線を引く。削除ブロックは変更箇所の次に対応づけられる本文要素の直前に置く。削除された Markdown は静的な要素として描画し、過去のリンクや画像の外部参照を持ち込まない。段落変更は共通テキストと追加・削除に分け、現在の本文のインライン要素を保持して `ins` と `del` を適用する。目次は現在の見出しデータを使う。

## 検証設計

- Vitest で Git の比較基準、作業ツリー、変更行の範囲、失敗時の診断と、本文内の変更の対応づけを確認する。
- Playwright で開発ルール相当のサイトを基準ブランチと作業ブランチからビルドし、追加節の連続線と標準レンダリング、削除節の位置と取り消し線、段落内の置き換え、重複の有無、変更なしの表示を確認する。カスタムスラッグ、翻訳フォールバック、通常ページとヒーロー付きページ、Git 除外設定も確認する。開発サーバーを起動したまま原本を編集・復元し、再読み込みで差分が反映・解消されることも確認する。

## 本文内差分の切り替え

[機能仕様](../specs/line-diff-display.md#差分表示の切り替え)（FR-009〜FR-014）に従い、生成済み本文差分の表示だけをブラウザーで切り替える。Git比較・比較対象・サイドバー・削除ページの生成方式は変更しない。

### 技術条件と変更範囲

- TypeScript、Astro、DOM、`localStorage` を使い、新規依存は追加しない。保存キーは `starlight-diff:<base>:body-visible` とする。
- 切り替え操作でGit比較・Markdown再解析・ネットワーク要求を行わない。変更対象は設定／仮想モジュール、Header／ThemeSelect、本文差分UI・制御、テスト、README。
- 機能側 `plan.md` は変更履歴と未決事項だけにし、固有情報のない補助設計文書は作らない。

### ヘッダーへの組み込み

- 比較有効時、原本対応ページと生成済み削除ページだけに描画する。404・原本のないページ・比較無効時は描画しない。
- `config:setup` で元の `Header`／`ThemeSelect` を保存し、props・slotを渡すラッパーとして再公開する。相対指定はAstro rootから解決する。
- 標準ヘッダーでは登録だけで自動配置し、通常幅ではテーマ切り替えの直左に置く。Starlight 0.43.2の `50rem` 未満ではテーマ領域が隠れるため、Header側に代替ボタンを置く。可視性を監視して操作可能なボタンを一つに保ち、検索・テーマ操作と既存UIは維持する。ThemeSelect由来のモバイルメニュー内ボタンも同じ状態へ同期する。
- `ThemeSelect` 拡張ポイントを使うカスタム構成と既存組み込みを保持する他プラグインには自動対応するが、厳密な並び順は保証しない。拡張ポイントを使わない独自ヘッダー向けに `starlight-diff/components/DiffToggle.astro` を公開する。既存組み込みを破棄する後続置換へは強制再配置しない。比較無効でも設定済みプラグインからの公開importは解決し、ボタン・制御を登録しない。

### ボタンの UI 契約

`button type="button"` と `aria-pressed` を用いる。ボタン内は差分SVGアイコン、表示ラベル（日本語は「差分表示」、英語は「Show diffs」）、状態を視覚化するトグルスイッチの順に配置し、ボタン自体に枠線を付けない。ON／OFF文字列は視覚表示しない。用途は日本語・英語のアクセシブル名（その他は英語）、状態は押下状態として読み上げ可能にする。スイッチの見た目は `aria-pressed` と同期し、ネイティブのEnter／Space動作を使い、ボタンを置換せずフォーカスを保つ。全ボタンは一つの状態に同期する。SVGは装飾として読み上げ対象外とする。

### 表示状態のモデルと保存

保存値は `on`／`off` のみ。初期化は有効な保存値を優先し、なければ設定 `defaultVisible` を使う。欠損・不正・削除済み・読取失敗は初期値へ戻す。クリック時は本文と全ボタンを先に同期し、保存失敗でも現在ページの操作を維持するが、次回の選択保持は保証しない。次回は読み出せる有効値を優先し、なければ初期値を使う。通知、無効化、cookie等の代替保存、既存タブへの即時同期は行わない。

キーはオリジンと正規化したAstro `base` でサイトを分離する。ページ・言語・比較ブランチは含めない。別タブ・再訪・戻る／進むでは保存値を再読込し、同じブラウザープロファイルで読み出せる範囲だけを保証する。

### 初期化とページのライフサイクル

比較有効時に限り、初期値と保存キーをクライアントへ渡す。`injectScript('head-inline', ...)` で本文解析前に `html[data-starlight-diff]` を設定し、ボタンを操作可能にする前に本文表示とARIA状態を一致させる。Git情報や原本の絶対パスは渡さない。

通常のページ読み込みでは、Starlightのテーマ表示と同様にheadで決めた状態をスイッチの見た目へ直接使う。ARIA状態が同期され操作可能になるまではスイッチのアニメーションを抑える。スイッチ自身で保存値を読み取らず、headの状態がまだない間はスイッチを表示しない。コントローラーは操作開始時に保存値を再読込して本文とARIAを同期する。

本文ごとの操作記録は冪等に登録する。bfcacheでは同じDOMと退避ノードを保持して `pageshow.persisted` 時に保存値へ同期する。非永続の離脱では記録・監視を解放する。ClientRouterでは `astro:before-swap` で保存状態を新Documentのhtml・ボタン・本文へ反映し、旧DOMを解放、`astro:page-load` で新DOMだけを登録する。これにより新ページの初回描画から保存状態を示す。

### 一つの本文を可逆に切り替える

`MarkdownContent` が生成した差分付きDOMを再利用し、`innerHTML`置換や本文複製をしない。プラグイン専用メタデータを使い、OFFでは削除ブロック・旧テキストを退避し、追加ラッパーを通常構造へ戻して装飾を外す。ONでは同じノードを元位置へ戻し装飾を復元する。リストの元 `value` 属性（存在有無を含む）を保存し、`start`・`reversed`・明示番号を維持する。削除本文は既存の安全な静的描画を使う。見出しID、リンク、コード動作、目次、サイドバー、削除ページは変えない。

### 切り替えの検証設計

- Vitest：設定値、元コンポーネント保持、保存値の優先・失敗、メタデータ、リスト番号、冪等な可逆操作を確認する。
- Playwright：標準／モバイル／カスタムヘッダー、比較無効・対象外ページ、ON／OFFの反復、保存と失敗、bfcache、ClientRouter、サイドバー・削除ページとの非干渉を確認する。既存のfixture・回帰テストを再利用し、仕様で定めた主要ケースを重複して列挙しない。
- ローカル確認は `docs/` を使う。検証で起動したサーバーは停止を確認し、ユーザー既存のサーバーや作業ツリーは変更しない。
