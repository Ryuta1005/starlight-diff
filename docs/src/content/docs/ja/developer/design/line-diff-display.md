---
title: 本文差分の生成と描画の設計
description: 原本の変更をブロック単位の変更計画にし、Starlight が描画した本文へ組み込む方法を定義する。
sidebar:
  order: 3
---

[コンテンツページの仕様](../../specs/001_content-page/)のうち、原本との対応付けと本文の差分表示に対応する。[変更データ](../git-comparison/#変更データ)の前後の原本を受け取り、差分付きの本文 HTML を作るまでを扱う。

比較のアプリケーション層が原本の行差分を求め、Markdown アダプターから前後の構文木を使ったブロック情報を取得する。`comparison/domain/plan-body-diff.ts` は行差分とブロック情報から変更計画を作り、`presentation/starlight/render-body-diff.ts` が描画済みの本文に適用する。

原本同士の比較には、リンク先や装飾の変更も分かるようにブロックの HTML 全体（`comparisonKey`）を使う。描画後の位置合わせには、Starlight が加えた装飾の影響を受けにくい照合キー（`signature`）を使う。Markdown の解析と照合キーの生成は `markup/parse-markdown.ts` と `markup/block-signature.ts` にまとめる。

```d2 pad=20 title="原本から変更計画を作り、描画済みの本文に適用する流れ"
direction: down

plan: "比較：原本から変更計画へ" {
  before: "変更前の Markdown"
  after: "変更後の Markdown"
  compare: "行とブロックを比較"
  prepare: "行差分を求め、markup で解析したブロック情報を準備"
  before -> prepare
  after -> prepare
  prepare -> compare
}

render: "描画：renderBodyDiff()" {
  label.near: bottom-center
  html: "Starlight が描画した\n現在の本文 HTML"
  apply: "ブロックを探して\n差分を組み込む"
  output: "差分付きの本文 HTML"
  html -> apply -> output
}

plan.compare -> render.apply: "BodyDiff"
```

<a id="astro-と-starlight-への組み込み"></a>

## ページと原本の対応

`MarkdownContent` を包み、スロットとして渡される現在の本文を一度だけ取得する。描画中の Starlight ルートが持つ `entry.filePath` から原本を特定する。パスの区切りを `/` にそろえ、プロジェクト相対の原本パスとして比較結果を参照する。[サイドバー](../sidebar-diff-display/#現行のルート)も、リンク先のルートから得た原本に同じ表現を使う。

```d2 pad=20 title="差分を表示するページの判定"
direction: down

classes: {
  skip: { style: { fill: "#f3f4f6"; stroke: "#6b7280"; font-color: "#374151" } }
}

page: "描画中のページ"
entry: "原本のある\ndocs エントリー？" { shape: diamond }
same: "コレクションの\n原本パスと一致？" { shape: diamond }
diff: "この原本の\n差分がある？" { shape: diamond }
render: "差分付きの本文を表示"
normal: "通常の本文を\nそのまま表示" { class: skip }

page -> entry
entry -> same: "はい"
same -> diff: "はい"
diff -> render: "はい"
entry -> normal: "いいえ"
same -> normal: "いいえ"
diff -> normal: "いいえ"
```

| ページ                    | 扱い                                                                |
| ------------------------- | ------------------------------------------------------------------- |
| カスタムスラッグ、`index` | エントリーの原本パスで対応付ける                                    |
| 翻訳フォールバック        | 実際に描画する言語の原本を使う                                      |
| 404、原本のない合成ページ | 差分表示の対象外                                                    |
| 削除ページ                | [専用のページ](../sidebar-diff-display/#削除ページの生成)で表示する |

<a id="行データと表示"></a>

## 変更ブロックの判定

見出し・段落・リスト・コードなど、本文直下の要素を1ブロックとする。変わっていないブロックを目印にし、その間に残ったブロックを変更として扱う。

```d2 pad=20 title="変更前後のブロックを対応付ける例"
direction: right

classes: {
  added: { style: { fill: "#dcfce7"; stroke: "#16a34a"; font-color: "#14532d" } }
  modified: { style: { fill: "#fef9c3"; stroke: "#ca8a04"; font-color: "#713f12" } }
  deleted: { style: { fill: "#fee2e2"; stroke: "#dc2626"; font-color: "#7f1d1d" } }
}

before: "変更前" {
  h: "見出し"
  p: "段落：設定は必須です" { class: modified }
  c: "コード" { class: deleted }
  e: "まとめ"
}

after: "変更後" {
  h: "見出し"
  p: "段落：設定は任意です" { class: modified }
  n: "表" { class: added }
  e: "まとめ"
}

before.h -> after.h: "同じ"
before.p -> after.p: "段落の編集"
before.e -> after.e: "同じ"
```

目印の間に残ったブロックは、先頭どうし、次に末尾どうしの順で編集の組にできるかを調べる。組にならなければ、変更前は削除、変更後は追加とする。

```d2 pad=20 title="変更前後のブロック1組を、編集または追加・削除に分ける判定"
direction: down

classes: {
  modified: { style: { fill: "#fef9c3"; stroke: "#ca8a04"; font-color: "#713f12" } }
  replaced: { style: { fill: "#fee2e2"; stroke: "#dc2626"; font-color: "#7f1d1d" } }
}

pair: "変更前後のブロック"
kind: "要素の種類は？" { shape: diamond }
list: "残りは\n1対1？" { shape: diamond }
text: "文字が\n変わった？" { shape: diamond }
similar: "1対1、または\n共通部分が過半？" { shape: diamond }
listEdit: "リストの編集\n項目ごとに表示" { class: modified }
paragraphEdit: "段落の編集\n単語ごとに表示" { class: modified }
replace: "削除 + 追加\nブロックごとに表示" { class: replaced }

pair -> kind
kind -> list: "同じ種類のリスト"
kind -> text: "段落どうし"
kind -> replace: "その他"
list -> listEdit: "はい"
list -> replace: "いいえ"
text -> similar: "はい"
text -> replace: "装飾だけ"
similar -> paragraphEdit: "はい"
similar -> replace: "いいえ"
```

| 補助規則             | 内容                                                                   |
| -------------------- | ---------------------------------------------------------------------- |
| 共通部分の割合       | 共通する文字数が、長い方の段落の半分を超える場合に「過半」とする       |
| 行の変更範囲との照合 | 前後両方にブロックがあるのに、どちらも変更行と重ならなければ記録しない |
| frontmatter          | 行番号を保ったまま空白に置き換え、本文の比較から外す                   |
| 新規ページ           | ブロックを比較せず、本文全体を追加とする                               |
| 差分が残らない場合   | 変更計画を作らず、通常の本文を表示する                                 |

## 変更計画のデータ

`BodyDiff` は、新規ページを表す `'new-page'` か、次の構造のどちらかになる。番号は、変更後のブロックの先頭からの位置を表す。

```d2 pad=20 title="BodyDiff のブロック差分の構造"
direction: right

plan: "BlockDiff" {
  shape: sql_table
  blocks: "照合キー[]"
  added: "番号[]"
  deleted: "Deletion[]"
  edited: "[番号, BlockEdit][]"
}

deletion: "Deletion" {
  shape: sql_table
  anchor: "挿入位置の番号"
  nodes: "変更前の要素[]"
}

edit: "BlockEdit" {
  shape: sql_table
  kind: "paragraph | list | list-start"
  payload: "変更前の要素、または開始番号の旧値・新値"
}

plan.deleted -> deletion
plan.edited -> edit
```

番号付きリストの読み取りでは、昇順で先頭項目に個別番号がないとき、リストの `start` が決める最初の番号を取り出す。比較ドメインは、対応したリストの項目照合キーが同じで、その番号だけが変わった場合に `list-start` を記録する。変更計画には、描画で使う変更前後の番号を渡す。

## 描画済み本文への適用

変更後の各ブロックを、描画済み HTML の要素と**種類・テキスト・出現順**で対応付ける。見出しリンクや構文強調を含む現在の HTML をそのまま使い、本文を描画し直さない。

追加ブロックと新規ページの囲みは、共通の HAST 要素として定義する。新規ページでは Starlight が描画した本文をそのまま囲みの子として直列化する。空白だけの本文はそのまま返す。

```d2 pad=20 title="ON で表示する本文の並び（上から順）"
grid-columns: 1
grid-gap: 12

classes: {
  added: { style: { fill: "#dcfce7"; stroke: "#16a34a"; font-color: "#14532d" }; width: 460 }
  modified: { style: { fill: "#fef9c3"; stroke: "#ca8a04"; font-color: "#713f12" }; width: 460 }
  deleted: { style: { fill: "#fee2e2"; stroke: "#dc2626"; font-color: "#7f1d1d" }; width: 460 }
  same: { width: 460 }
}

h: "見出し（現在の要素）" { class: same }
p: "段落の編集：現在の段落の中に旧テキストと新テキスト" { class: modified }
c: "削除ブロック：次に対応付く要素の直前" { class: deleted }
n: "追加ブロック：連続する分を1本の線でまとめる" { class: added }
e: "まとめ（現在の要素）" { class: same }
```

`list-start` は変更前後の番号をリストの直前に表示する。別のプラグインが現在の番号を変えた場合は、計画の新しい番号と出力が一致するリストだけに表示する。番号の注釈全体を、通常表示で取り除く専用のトグル種別 `list-start-change` で包む。

| 変更                     | 出力する構造                            | `data-starlight-diff-toggle` | 見た目                      |
| ------------------------ | --------------------------------------- | ---------------------------- | --------------------------- |
| 追加ブロック・新規ページ | `div.starlight-diff-added` で包む       | `added-wrapper`              | 左に緑線                    |
| 削除ブロック             | `div.starlight-diff-removed` を挿入     | `removed-block`              | 左に赤線、背景、取り消し線  |
| 追加テキスト             | `ins.starlight-diff-inline-added`       | `inline-added`               | 緑の背景                    |
| 旧テキスト               | `del.starlight-diff-inline-removed`     | `inline-removed`             | 赤字、取り消し線            |
| 追加されたリスト項目     | `li` に `starlight-diff-added` を付ける | `added-item`                 | 左に緑線                    |
| 削除されたリスト項目     | `li.starlight-diff-removed` を挿入      | `removed-item`               | 左に赤線、背景、取り消し線  |
| 番号付きリストの既存項目 | `value` を補正し、元の値を記録する      | `list-item`                  | 番号を維持する              |
| 開始番号の変更           | 変更前後の値をリスト直前に示す          | `list-start-change`          | OFFでは現行リストだけを残す |

`presentation/ui/body-diff/markup.ts` は HAST から独立し、本文レンダラーとブラウザーで共有するクラスと目印の値を定義する。共有属性の `data-starlight-diff-toggle`、`data-starlight-diff-original-value`、`data-starlight-diff-original-value-present` も同じモジュールが定義し、HTML の属性名と HAST のプロパティ名を対で持つ。本文レンダラーは HAST のプロパティ名を使って既存の HTML と同じ属性名・値を出力し、ブラウザーは HTML の属性名を使う。

同じディレクトリの `elements.ts` がタグ、クラス、属性の組み合わせを型付きの HAST 要素定義として持つ。本文レンダラーはこれらの定義を使って、上表の HTML を生成する。

[表示モードの切り替え](../display-mode-switch/#一つの本文を可逆に切り替える)では、`browser/body-diff-selectors.ts` が共有の目印から用途別のセレクターを作り、`toggle-body.ts` が選択した要素を操作する。

`list-item` は、削除項目を差し込んだときに番号を維持するため、`value` を補正した既存項目に付ける。ブラウザーは差分表示を OFF にすると、共有の `data-starlight-diff-original-value` と `data-starlight-diff-original-value-present` を読み、元の `value` を復元する。

| 例外的な条件                         | 扱い                                                                 |
| ------------------------------------ | -------------------------------------------------------------------- |
| 対応する要素が見つからない追加・編集 | 装飾せず、現在の本文を残す                                           |
| 削除位置より後に対応する要素がない   | 本文の末尾に削除ブロックを置く                                       |
| 画像を含む段落の編集                 | 段落内の差分を付けず、現在の段落を残す                               |
| リスト項目の照合キーがすべて一致     | 項目差分は付けない                                                   |
| 番号付きリストからの項目の削除       | `start`・`reversed`・明示された `value` に従い、現在の番号を固定する |
| 目次                                 | 現在の見出しだけを使う                                               |
| サイト内検索                         | 削除ブロックを Pagefind の対象から外す                               |

### 削除内容の安全な描画

過去の内容を表示しても、外部参照や操作が復活しないようにする。

| 変更前の要素               | 描画結果                   |
| -------------------------- | -------------------------- |
| リンク                     | 中のテキストだけ           |
| 画像                       | 代替テキスト               |
| チェックボックスなどの入力 | 表示しない                 |
| 生の HTML・コメント        | 表示しない                 |
| その他の要素               | 属性をすべて除いた同じ要素 |

## 設計判断

| 判断                             | 理由                                                                   | 行わないこと                       |
| -------------------------------- | ---------------------------------------------------------------------- | ---------------------------------- |
| 描画済みの本文を再利用する       | 見出しリンク・構文強調・コンポーネントを保てる                         | 本文を独自に描画し直す             |
| 変わらないブロックを目印にする   | 行の比較だけでは、無関係な空行やコードの囲みどうしが対応することがある | 行の差分をそのまま本文に当てはめる |
| エントリーの原本パスで対応付ける | カスタムスラッグ・`index`・翻訳フォールバックでも正しく対応する        | URL から原本パスを逆算する         |

## 検証設計

| 観点             | 手段       | 確認すること                                                                                       |
| ---------------- | ---------- | -------------------------------------------------------------------------------------------------- |
| 行の範囲         | Vitest     | 変更行の開始位置と行数                                                                             |
| 本文内の対応付け | Vitest     | 追加・削除・段落・リストが正しい位置と構造で出力されること                                         |
| 追加・削除・編集 | Playwright | 基準ブランチと作業ブランチからビルドし、追加節の連続線、削除節の位置と取り消し線、段落内の置き換え |
| 標準表示の維持   | Playwright | 標準のレンダリングを保ち、本文が重複せず、変更なしのページが通常表示になること                     |
| ページの種類     | Playwright | カスタムスラッグ、翻訳フォールバック、通常ページ、ヒーロー付きページ、Git の除外設定               |
| 開発サーバー     | Playwright | 稼働中に原本を編集・復元し、再読み込みで差分が反映・解消されること                                 |

## 移転した節

過去の作業記録から参照される見出しは、次の設計書へ移した。

| 旧見出し                                                                              | 移転先                                                                         |
| ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| <a id="技術構成"></a>技術構成                                                         | [全体アーキテクチャ](../architecture/#技術構成)                                |
| <a id="プラグイン設定"></a>プラグイン設定                                             | [全体アーキテクチャ](../architecture/#プラグイン設定)                          |
| <a id="処理フロー"></a>処理フロー                                                     | [全体アーキテクチャ](../architecture/#ビルド時と開発時の流れ)                  |
| <a id="比較基準の確定と作業ツリーの取得"></a>比較基準の確定と作業ツリーの取得         | [Git比較と変更データ](../git-comparison/#比較基準の確定と作業ツリーの取得)     |
| <a id="原本比較の高速化"></a>原本比較の高速化                                         | [Git比較と変更データ](../git-comparison/#原本比較の高速化)                     |
| <a id="ページ変更種別とサイドメニューの表示"></a>ページ変更種別とサイドメニューの表示 | [サイドバーと削除ページ](../sidebar-diff-display/#項目に付ける状態)            |
| <a id="本文内差分の切り替え"></a>本文内差分の切り替え                                 | [表示モードの切り替え](../display-mode-switch/)                                |
| <a id="技術条件と変更範囲"></a>技術条件と変更範囲                                     | [表示モードの切り替え](../display-mode-switch/#技術条件と変更範囲)             |
| <a id="ヘッダーへの組み込み"></a>ヘッダーへの組み込み                                 | [表示モードの切り替え](../display-mode-switch/#ヘッダーへの組み込み)           |
| <a id="ボタンの-ui-契約"></a>ボタンの UI 契約                                         | [表示モードの切り替え](../display-mode-switch/#ボタンの-ui-契約)               |
| <a id="表示状態のモデルと保存"></a>表示状態のモデルと保存                             | [表示モードの切り替え](../display-mode-switch/#表示状態のモデルと保存)         |
| <a id="初期化とページのライフサイクル"></a>初期化とページのライフサイクル             | [表示モードの切り替え](../display-mode-switch/#初期化とページのライフサイクル) |
| <a id="一つの本文を可逆に切り替える"></a>一つの本文を可逆に切り替える                 | [表示モードの切り替え](../display-mode-switch/#一つの本文を可逆に切り替える)   |
| <a id="切り替えの検証設計"></a>切り替えの検証設計                                     | [表示モードの切り替え](../display-mode-switch/#切り替えの検証設計)             |
