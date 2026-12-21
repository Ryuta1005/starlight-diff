---
title: 行単位の差分表示の設計
description: Git の比較基準、Starlight の原本ファイルとの対応、本文差分とページ変更種別の生成を定義する。
---

[行単位の差分表示の仕様](../../specs/line-diff-display/)に対応する。比較後の内容は同仕様の FR-001 に従って、開発サーバーでの表示時またはビルド時の作業ツリーから取得する。Git の変更行を Starlight の本文の要素に対応づける。

## 技術構成

- 実装は `packages/starlight-diff` に置く。TypeScript、Astro、Starlight とローカルの Git コマンドを使う。通常のワークスペース検証では lockfile の解決版である Astro 7.5.0／Starlight 0.43.2 と Node.js 24 を使う。peer dependency は Astro `>=7.4.14 <8.0.0`、Starlight `>=0.42.0 <0.44.0` とする。最小対応組み合わせの Astro 7.4.14／Starlight 0.42.0 は隔離したワークスペースでビルドを検証済み。Node.js の実行下限は `>=22.23.4`。既知のAstro脆弱性[GHSA-r3h5-4585-7x3w](https://github.com/withastro/astro/security/advisories/GHSA-r3h5-4585-7x3w)、[GHSA-mh32-jxcr-mh9f](https://github.com/withastro/astro/security/advisories/GHSA-mh32-jxcr-mh9f)、[GHSA-r7x2-725f-h4m9](https://github.com/withastro/astro/security/advisories/GHSA-r7x2-725f-h4m9)、[GHSA-3285-4h5r-3q5x](https://github.com/withastro/astro/security/advisories/GHSA-3285-4h5r-3q5x)の修正前版をサポート対象に含めない。Starlight 0.40はAstro 6系を要求し、0.41はAstro 7対応を宣言する一方で推移依存がAstro 7を許可しないため対象外とする。旧バージョンのルートデータ取得分岐は実装に残すが、現行peer範囲外のバージョン互換性は保証しない。
- Git コマンドの呼び出しに simple-git を使う。変更行の比較と段落内の置き換えには jsdiff を使う。Markdown の構造と原本内の行範囲を mdast-util で取得し、Starlight がレンダリングした本文に対応づける。
- 本文差分と追加・修正・削除ページの情報を生成し、Vite 仮想モジュール経由で本文コンポーネントとサイドバー middleware に渡す。ビルド時は事前計算し、開発時はページまたはサイドバー要求時に取得する。
- 対象範囲はローカルの `docs` コレクションが使う Markdown 系のテキスト原本。性能目標は[仕様の受け入れ条件](../../specs/line-diff-display/#比較処理の性能-1)に従う。対象ディレクトリに Git の列挙を絞り、同一パスを一度だけ比較する。

## プラグイン設定

公開設定の名前・型・指定可能な値・既定値・設定同士の関係は[プラグイン設定の仕様](../../specs/plugin-configuration/#設定項目)を正本とする。この節では内部の検証と登録方法を扱う。

`starlightDiff(options)` は `defaultVisible` の型を検証し、[初期表示の仕様](../../specs/plugin-configuration/#本文内差分の初期表示)に従って値を正規化する。初期表示の値を比較処理の登録判定に使わない。ブランチ指定時は完全一致のローカル参照を検証し、原本の列挙には `docsDir` と `docsPattern` を渡す。

Starlight に差分プラグインを設定した場合、比較の有無にかかわらず、比較処理とは独立して内部設定モジュール `virtual:starlight-diff/config` を Vite に供給する。`baseBranch` 未設定時は比較無効の判別値だけを供給し、比較用 integration を登録しない。比較有効時だけ比較設定とファイル変更情報を供給する。Header／ThemeSelect のラッパーとブラウザー用スクリプトの登録条件は[表示モードの切り替え設計](../display-mode-switch/#責務境界とサイドメニューの絞り込み)に従う。

ビルド時は、無効な設定、リポジトリやブランチの解決失敗、対象原本・blob の読み取り失敗、本文差分の計算失敗を例外として伝播する。指定ブランチ名と失敗した処理をエラーに含め、ファイル比較の失敗には対象パスも含める。

## 比較基準の確定と作業ツリーの取得

1. 最終的な Astro の `config.root` から Git の作業ツリールートを取得する。設定値から `refs/heads/<baseBranch>` を組み立て、`git show-ref --verify --hash` で完全一致の参照を一度解決し、コミットとして検証する。同じサイトの比較ではこのコミット ID を使う。
2. [原本のディレクトリと対象パターンの設定仕様](../../specs/plugin-configuration/#原本のディレクトリと対象パターン)に従い、作業ツリーと基準コミットの両方の原本を `docsDir` と `docsPattern` で絞る。`docsDir` を省略した場合の既定値は `config.srcDir/content/docs/` とする。`git ls-files --cached --others --exclude-standard -z` の結果と基準コミットにある原本パスを突き合わせる。追跡済みファイルには Git の通常の扱いを適用し、未追跡ファイルは `.gitignore` など Git 標準の除外設定に従う。基準コミットにあり作業ツリーから消えた原本を削除ページの対象にする。リポジトリ外のパスとバイナリは対象外。
3. 固定したコミットの `git ls-tree -r -z` から、リポジトリ相対の同一パスにある通常ファイルの完全な blob ID を取得する。名前をパス区切りや引用符として解釈し直さず、既存の原本パスの絞り込みと作業ツリーの読み取りを行う。
4. [原本比較の高速化](#原本比較の高速化)に従って同一内容を先に除外し、必要な基準 blob をバイト列として読む。比較基準に同じパスの原本がなければ新規ページ、作業ツリーから消えた基準原本は削除ページとして扱う。
5. バイナリの判定は、Git と同様に先頭8,000バイトに NUL が含まれるかで行う。変更のあるテキスト原本は UTF-8 として読み、メモリ上で比較する。Git コマンドの起動失敗と異常終了はエラーとして伝播する。作業ツリー、インデックス、参照は書き換えない。

### 原本比較の高速化

全対象原本の変更一覧を取得する際、変更のない原本まで個別に `git cat-file` を起動することがページ遷移の待ち時間の主因になる。同一内容の判定をローカルのハッシュ計算で行い、基準側の内容が必要なファイルに読み取りを限定する。

- `git.ts` の `collectChangedSources()` が原本の列挙・読み取り・変更の判定を引き続き所有する。`prepareDiffs()` の `filesOnly` と `sourcePath` を含む既存契約を使い、ビルド、開発時の本文・サイドメニュー・削除ページの全経路が同じ処理を利用する。
- 現行ファイルと基準 blob ID の両方がある場合、すでに読み取った現行の `Buffer` から Git の blob ID を計算する。完全な ID が40桁の16進数なら SHA-1、64桁なら SHA-256 を使い、Node.js 標準の `node:crypto` で `blob <バイト数>\0` のヘッダーと原本のバイト列を順にハッシュする。改行・文字コード・Git の clean filter による変換を行わず、ディスクから読み取ったバイト列で計算する。ハッシュ計算の失敗も `runOperation()` で扱い、比較基準名・処理名・リポジトリ相対の原本パスと元の例外を保持して伝播する。
- 計算した ID と基準の ID が同一なら、その原本の比較を終了する。ID が異なる場合は既存の `binaryCatFile(['blob', blobId])` で基準 blob を取得し、前後のバイト列を比較してバイナリの除外・変更分類を行う。基準に存在する削除原本も同じ読み取り経路を使う。追加原本は現行の原本だけで判定する。必要な読み取りの失敗は、従来どおり比較基準・処理名・対象パスを含むエラーとして扱う。
- Git の置換参照が存在する場合は、blob ID が取得する内容と異なる可能性がある。比較ごとに `git replace --list` を使って置換参照の有無を確認し、存在する場合は従来のバイト列比較を使う。認識できない ID 形式の場合も従来の比較を使う。置換参照の列挙失敗はエラーとして扱う。
- ID の計算と内容の比較には、同じ読み取りで得た現行のバイト列を使う。比較基準のコミットは各比較の開始時に解決し、原本の列挙・読み取りも各比較で行う。リクエスト間に比較結果を保存する状態やプラグイン独自のファイル監視は導入しない。
- 変更候補の基準 blob の読み取りは既存の Git 呼び出しを再利用する。多数の変更候補に対する一括取得は、性能検証後に必要性を判断する。

## Astro と Starlight への組み込み

`astro:config:done` で最終設定を受け取り、`astro:build:start` で本文差分と追加・修正・削除ページの情報をまとめて作る。Starlight の `MarkdownContent` を拡張し、元のコンポーネントとスロットを通して本文を表示する。開発サーバーでは、仮想モジュールから取得した関数をページ描画時に呼び出し、そのページの原本だけを比較する。これにより、編集した原本と最新の比較基準を再起動なしで確認できる。

現行のルートデータまたは従来の `Astro.props.entry` から `docs` エントリーを取得し、コレクションの原本パスと照合する。翻訳フォールバックは実際に描画するエントリーの原本を使う。通常の Markdown 本文を持たない合成ページと404は差分表示の対象外とする。

## ページ変更種別とサイドメニューの表示

比較処理が各原本を追加・修正・削除・変更なしに分類し、その結果をサイドメニュー middleware に渡す。middleware は追加を緑文字と `U`、修正を黄色文字と `M`、削除を赤文字と `D` で示す。状態は差分表示のON／OFFにかかわらず表示し、表示モードに応じた項目の絞り込みは[表示モードの切り替え設計](../display-mode-switch/#責務境界とサイドメニューの絞り込み)が担う。

変更一覧は `files.added`、`files.modified`、`files.deleted` に分ける。変更前がなく変更後がある原本を追加、両方があり内容が異なる原本を修正、変更後がない原本を削除とする。同一内容の原本は変更一覧に含めない。サイドメニュー middleware は原本パスに対応するリンクへ `data-starlight-diff="added|modified|deleted"` を付け、変更のないリンクには属性を付けない。

追加・修正ページは現行の `docs` コレクションと原本パスを照合し、既存のサイドメニュー項目へ状態を付ける。削除ページは[FR-008の配置・表示規則](../../specs/line-diff-display/#サイドメニューの追加修正削除表示)に従い、サイドメニュー middleware が項目の配置とラベルを決め、削除ページのコンポーネントがページ見出しを決める。

削除ページは `/diff/deleted/` 配下（言語ディレクトリがある場合はその配下）に生成する。基準コミットの Markdown を既存のパーサーで静的に描画し、本文の見出しに目次から参照する ID を割り当てる。過去のリンクと画像は本文中のテキストとして表示する。ビルド時は本文差分と同じ比較結果を使う。開発時はメニューを描画する際に追加・修正・削除の状態を調べる。

削除ページへの既存の遷移・配置を維持する。絞り込みは他の変更項目と同じ状態属性を使い、削除ページのルート解決に新たな保証を設けない。

## 処理フロー

図はデータ生成と表示の2段階に分けている。ビルド時は本文差分とファイル変更をまとめて事前計算する。開発時は本文差分をページ単位で、ファイル変更一覧をサイドバー要求時に取得する。ページ変更種別の表示と削除ページは本文差分とは別の表示経路を通る。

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
enumerate: "content/docs の Markdown / MDX\n作業ツリーと基準 tree のパスを統合"
read: "作業ツリーの原本を読み込む\n基準 blob ID と現行のハッシュを比較"
unchanged: "同一 ID\n基準 blob の読み取りを省略"
readBaseline: "必要な基準 blob だけ読み込む\n前後のバイト列を比較"
classify: "ファイルの状態を分類"
ignored: "同一内容・バイナリ等\n差分対象外"
added: "追加ページ\nfiles.added に記録"
modified: "修正ページ\nfiles.modified に記録"
deleted: "削除ページ\n旧 Markdown を files.deleted に記録"
bodyPlan: "planBodyDiff()\n行差分と Markdown ブロックを照合"
newBody: "新規ページ: 全本文を追加扱い\n既存ページ: 追加・削除・段落／リスト編集"
result: "prepareDiffs() の結果\ndiffs map + files.added / files.modified / files.deleted"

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
validate -> enumerate -> read
read -> unchanged: "同一 ID・短絡可能"
read -> readBaseline: "変更候補・削除・通常比較"
read -> classify: "基準にない"
readBaseline -> classify
classify -> ignored: "同一 / binary"
classify -> added: "基準にない"
classify -> modified: "前後に存在"
classify -> deleted: "作業ツリーにない"
modified -> bodyPlan: "filesOnly でない場合"
added -> bodyPlan: "filesOnly でない場合"
bodyPlan -> newBody -> result
added -> result: "files.added"
modified -> result: "files.modified"
deleted -> result: "files.deleted"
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
changedLinks: "追加 U / 修正 M の項目に状態を付与\n緑 / 黄"
deletedLinks: "既存の配置と削除ページへの遷移を維持\n赤文字と D"
deletedRoute: "注入された diff/deleted/[id] route\n旧 Markdown を取得"
deletedRender: "renderDeletedMarkdown()\nリンク・画像などを安全な静的内容に変換"
deletedPage: "削除ページとして表示"

diffSource -> markdown -> entry
entry -> slot: "差分あり"
slot -> renderDiff
entry -> normal: "差分なし / docs 以外"
filesSource -> middleware
middleware -> changedLinks: "追加・修正ページ"
changedLinks -> markdown: "変更ページを開く"
middleware -> deletedLinks: "削除あり"
deletedLinks -> deletedRoute -> deletedRender -> deletedPage
```

## 行データと表示

jsdiff の行比較から連続した変更行の範囲を得る。差分取得時に読んだ原本を Markdown として解析し、ブロック単位で追加・削除を判定する。前後双方にブロックがある変更では、原本内の行範囲を変更行と照合する。frontmatter は行番号を維持して取り除く。レンダリング済み本文のブロックを要素の種類・テキスト・出現順で対応づけ、見出しリンクや構文強調を含む現在の HTML を再利用する。

連続した追加ブロックをまとめて左の緑線を引く。削除ブロックは変更箇所の次に対応づけられる本文要素の直前に置く。削除された Markdown は静的な要素として描画し、過去のリンクや画像の外部参照を持ち込まない。段落変更は共通テキストと追加・削除に分け、現在の本文のインライン要素を保持して `ins` と `del` を適用する。目次は現在の見出しデータを使う。

## 検証設計

- Vitest で Git の比較基準、作業ツリー、変更行の範囲、失敗時の診断と、本文内の変更の対応づけを確認する。
- Playwright で開発ルール相当のサイトを基準ブランチと作業ブランチからビルドし、追加節の連続線と標準レンダリング、削除節の位置と取り消し線、段落内の置き換え、重複の有無、変更なしの表示を確認する。カスタムスラッグ、翻訳フォールバック、通常ページとヒーロー付きページ、Git 除外設定も確認する。既存の削除ディレクトリ E2E で削除項目の階層、遷移、削除本文の表示を確認する。開発サーバーを起動したまま原本を編集・復元し、再読み込みで差分が反映・解消されることも確認する。
- 原本比較の性能改善では、同一 ID の原本に対して `cat-file` が起動されず、基準内容が必要な修正・削除原本では読み取りが行われることを Git コマンドの観測で確認する。SHA-1・SHA-256 の一時リポジトリ、改行を含むバイト列、置換参照、追加・修正・削除、除外パターン、未追跡・ステージ済みの変更、バイナリおよび必要な基準 blob の読み取り失敗を確認する。既存の読み取り失敗テストは、基準 blob の読み取りが必要な原本を使ってエラー伝播を検証する。
- ハッシュ計算失敗時のエラー文脈と元の例外を検証する。基準 blob を異なる内容の blob に置換し、現行原本が置換前の ID と一致する条件での差分を確認する。認識できない blob ID は、桁数が異なる場合と非16進文字を含む場合に、基準 blob の読み取りを経た変更あり・変更なしを確認する。開発サーバーで基準を更新するケースでは事前に比較用コミットを作成し、稼働中に基準ブランチの参照だけを更新して本文差分の変化を確認する。
- [性能の受け入れ条件](../../specs/line-diff-display/#比較処理の性能-1)に従い、同じ fixture・依存バージョン・ブラウザー・実行環境で改善前後のページ遷移を計測し、比較結果も確認する。実行時間の計測は専用の性能検証として扱い、通常の自動テストでは不要な `cat-file` 呼び出しの有無を決定的な回帰検証に使う。通常のビルド・開発サーバーの回帰テストも実施する。

## 表示モード設計への移転案内

表示モードの実現方法は[表示モードの切り替え設計](../display-mode-switch/)へ移動した。過去の作業記録から参照されるアンカーを維持する。

- <a id="本文内差分の切り替え"></a>[表示モードの切り替え](../display-mode-switch/)
- <a id="技術条件と変更範囲"></a>[技術条件と変更範囲](../display-mode-switch/#技術条件と変更範囲)
- <a id="ヘッダーへの組み込み"></a>[ヘッダーへの組み込み](../display-mode-switch/#ヘッダーへの組み込み)
- <a id="ボタンの-ui-契約"></a>[ボタンの UI 契約](../display-mode-switch/#ボタンの-ui-契約)
- <a id="表示状態のモデルと保存"></a>[表示状態のモデルと保存](../display-mode-switch/#表示状態のモデルと保存)
- <a id="初期化とページのライフサイクル"></a>[初期化とページのライフサイクル](../display-mode-switch/#初期化とページのライフサイクル)
- <a id="一つの本文を可逆に切り替える"></a>[一つの本文を可逆に切り替える](../display-mode-switch/#一つの本文を可逆に切り替える)
- <a id="切り替えの検証設計"></a>[切り替えの検証設計](../display-mode-switch/#切り替えの検証設計)
