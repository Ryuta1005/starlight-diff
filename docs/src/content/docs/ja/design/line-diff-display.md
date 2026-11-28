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

既存の `starlightDiff(options)` の設定オブジェクトに `baseBranch?: string` を加える。指定できる値はビルド環境のローカルブランチ名（例 `main`、`release/v1`）。タグ、コミット ID、リビジョン式をブランチ名として解決しない。空文字列や空白のみの値は無効な設定として扱う。

`baseBranch` を省略すると Git 比較は無効となる。

ビルド時は、無効な設定、リポジトリやブランチの解決失敗、対象原本・blob の読み取り失敗、本文差分の計算失敗を例外として伝播する。指定ブランチ名と失敗した処理をエラーに含め、ファイル比較の失敗には対象パスも含める。

## 比較基準の確定と作業ツリーの取得

1. 最終的な Astro の `config.root` から Git の作業ツリールートを取得する。設定値から `refs/heads/<baseBranch>` を組み立て、`git show-ref --verify --hash` で完全一致の参照を一度解決し、コミットとして検証する。同じサイトの比較ではこのコミット ID を使う。
2. `config.srcDir/content/docs/` に対象を絞り、`git ls-files --cached --others --exclude-standard -z` の結果と基準コミットにある原本パスを突き合わせる。追跡済みファイルには Git の通常の扱いを適用し、未追跡ファイルは `.gitignore` など Git 標準の除外設定に従う。基準コミットにあり作業ツリーから消えた原本を削除ページの対象にする。リポジトリ外のパスとバイナリは対象外。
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
enumerate: "content/docs の Markdown / MDX\n作業ツリーと基準 tree のパスを統合"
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
