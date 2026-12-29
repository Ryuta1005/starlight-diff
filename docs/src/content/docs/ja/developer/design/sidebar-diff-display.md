---
title: サイドバーと削除ページの設計
description: サイドバー項目への変更状態の付与、削除項目の配置、削除ページの生成を定義する。
sidebar:
  order: 4
---

[サイドバーの仕様](../../specs/002_sidebar/)に対応する。[変更一覧](../git-comparison/#変更データ)を受け取り、サイドバーと削除ページに反映するまでを扱う。ON／OFF による絞り込みは[表示モードの切り替え設計](../display-mode-switch/#責務境界とサイドメニューの絞り込み)が担う。

```d2 pad=20 title="変更一覧からサイドバー項目と削除ページを作る流れ"
direction: down

classes: {
  added: { style: { fill: "#dcfce7"; stroke: "#16a34a"; font-color: "#14532d" } }
  modified: { style: { fill: "#fef9c3"; stroke: "#ca8a04"; font-color: "#713f12" } }
  deleted: { style: { fill: "#fee2e2"; stroke: "#dc2626"; font-color: "#7f1d1d" } }
}

changes: "変更一覧" {
  added: "added" { class: added }
  modified: "modified" { class: modified }
  deleted: "deleted" { class: deleted }
}

match: "既存のリンクと\n原本を対応付け"
place: "残った削除原本を配置"
sidebar: "サイドバー" {
  label.near: bottom-right
  u: "U 追加ページ" { class: added }
  m: "M 修正ページ" { class: modified }
  d: "D 削除ページ" { class: deleted }
}
page: "削除ページ" { class: deleted }

changes.added -> match
changes.modified -> match
changes.deleted -> match
match -> sidebar.u
match -> sidebar.m
match -> sidebar.d: "元のリンクあり"
match -> place: "元のリンクなし"
place -> sidebar.d
sidebar.d -> page: "開く"
```

<a id="ページ変更種別とサイドメニューの表示"></a>

## 項目に付ける状態

middleware は `data-starlight-diff` と読み上げ名を設定する。削除項目ではリンク先とラベルも更新、または新規作成する。色と文字は CSS が変更状態から決め、状態は ON／OFF にかかわらず残す。

| 種別     | `data-starlight-diff` | 文字 | 色                                                         | 読み上げ名への追記（日／英） | リンク先         |
| -------- | --------------------- | ---- | ---------------------------------------------------------- | ---------------------------- | ---------------- |
| 追加     | `added`               | `U`  | 緑                                                         | 追加／Added                  | 元のまま         |
| 修正     | `modified`            | `M`  | 橙の CSS 変数を優先し、黄の CSS 変数をフォールバックに指定 | 修正／Modified               | 元のまま         |
| 削除     | `deleted`             | `D`  | 赤                                                         | 削除／Deleted                | 削除ページへ変更 |
| 変更なし | 付けない              | —    | —                                                          | —                            | 元のまま         |

## リンクと原本の対応付け

サイドバーのあるページでは、`docs` コレクションのエントリー ID からURLを組み立て、そのURLと `filePath` の対応表を作る。末尾の `/`・`index.html`・`.html` の違いは比較前にそろえる。

明示サイドバー項目の `slug` が参照する原本を削除して参照先のルートがなくなると、Starlight がルートデータの組み立てでエラーを出す。この場合はプラグインの middleware が実行される前にビルドが失敗する。

```d2 pad=20 title="サイドバーの各リンクに変更状態を付ける判定"
direction: down

classes: {
  added: { style: { fill: "#dcfce7"; stroke: "#16a34a"; font-color: "#14532d" } }
  modified: { style: { fill: "#fef9c3"; stroke: "#ca8a04"; font-color: "#713f12" } }
  deleted: { style: { fill: "#fee2e2"; stroke: "#dc2626"; font-color: "#7f1d1d" } }
  skip: { style: { fill: "#f3f4f6"; stroke: "#6b7280"; font-color: "#374151" } }
}

item: "サイドバーのリンク"
source: "現在の原本に\n対応する？" { shape: diamond }
kind: "変更一覧の\nどれ？" { shape: diamond }
previous: "削除原本の\n元の URL と一致？" { shape: diamond }
u: "U 追加" { class: added }
m: "M 修正" { class: modified }
d: "D 削除" { class: deleted }
none: "状態なし" { class: skip }
removedLink: "D 削除" { class: deleted }
unrelated: "状態なし" { class: skip }

item -> source
source -> kind: "はい"
source -> previous: "いいえ"
kind -> u: "added"
kind -> m: "modified"
kind -> d: "deleted"
kind -> none: "なし"
previous -> removedLink: "はい"
previous -> unrelated: "いいえ"
```

| 対象               | 照合の範囲                                                                                                                                                                                             |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 現在の原本         | `docs` コレクションの実在エントリー。ビルド時は下書きを除く                                                                                                                                            |
| 翻訳フォールバック | フォールバックで生成されたURLは対応表に加えない。そのURLが実在エントリーと一致しない場合、本文の差分があってもサイドバーに追加・修正の状態は付かない                                                   |
| 削除原本           | `DeletedDocument.locale` が表示中のページのロケールと一致するもの                                                                                                                                      |
| 削除原本の元の URL | 基準側の frontmatter の `slug`、なければ原本パスから拡張子を除いた値を使う。どちらも `.normalize()` で NFC に正規化し、末尾の `index` を除く。空白や大文字を標準ローダーのスラッグへ変換する処理はない |
| 外部リンク         | 対象外                                                                                                                                                                                                 |

## 削除項目の配置

削除原本ごとに次の順で配置先を決める。

```d2 pad=20 title="削除項目の配置先を決める優先順位"
direction: down

classes: {
  deleted: { style: { fill: "#fee2e2"; stroke: "#dc2626"; font-color: "#7f1d1d" } }
}

linked: "元のリンクが\n残っている？" { shape: diamond }
auto: "自動生成の設定に\n当てはまる？" { shape: diamond }
ancestor: "原本フォルダーか祖先に\n対応する階層がある？" { shape: diamond }
p1: "1. 元の位置" { class: deleted }
p2: "2. 自動生成の階層\n（消えた階層は復元）" { class: deleted }
p3: "3. 原本フォルダー自身、\nなければ最も近い祖先" { class: deleted }
p4: "4. サイドバー直下" { class: deleted }

linked -> p1: "はい"
linked -> auto: "いいえ"
auto -> p2: "はい"
auto -> ancestor: "いいえ"
ancestor -> p3: "はい"
ancestor -> p4: "いいえ"
```

| 表示する場所   | 基準側に `title` がある | `title` がなく、元のリンクがある | どちらもない                   |
| -------------- | ----------------------- | -------------------------------- | ------------------------------ |
| 項目のラベル   | `title`                 | 元のリンクのラベル               | 原本ディレクトリからの相対パス |
| ページの見出し | `title`                 | 原本ディレクトリからの相対パス   | 原本ディレクトリからの相対パス |

復元するのは自動生成されたフォルダーの階層だけとする。サイトの利用者が明示した並びとグループは変更しない。

## 削除ページの生成範囲

[002-FR-002](../../specs/002_sidebar/#fr-002削除ページの公開範囲) に従い、サイドバー、事前生成、開発時の直接アクセスが同じ `FileChanges.deleted` を使う。[対象原本の絞り込み](../git-comparison/#対象原本の絞り込み) で除外されたパスはこの一覧に入らない。URL から原本を探索したり、表示側で条件を再解釈したりしない。

現存ページの `filePath` は本文やリンクとの対応付けに使う。削除原本には従来どおり基準側の情報を使い、独自の ID 生成、公開履歴の照合、下書きやスキーマの事前評価は追加しない。

## 削除ページの生成

注入するルートは `/[...locale]/diff/deleted/[id]`。リンクには Astro の `base` を付け、ビルド形式が `file` なら `.html`、それ以外では `trailingSlash: 'never'` なら末尾なし、ほかは `/` を付ける。

原本の先頭ディレクトリ名が、[プラグイン登録時に取得したロケール](../architecture/#プラグイン設定)と一致すれば、リンクにそのロケールを付ける。Astro の `i18n` だけから Starlight に導出されるロケールは、登録時の一覧に含まれない。

```d2 pad=20 title="開発時の例：削除ページを開いてから表示するまで"
shape: sequence_diagram

reader: "ブラウザー"
route: "DeletedPage.astro"
changes: "変更一覧"
render: "markdown.ts"

reader -> route: "id と言語で要求"
route -> changes: "削除原本を探す"
changes -> route: "基準側の Markdown" { style.stroke-dash: 4 }
route -> render: "静的な HTML に変換"
render -> route: "本文 + 目次の見出し" { style.stroke-dash: 4 }
route -> reader: "StarlightPage で表示" { style.stroke-dash: 4 }
```

| 観点         | 扱い                                                                                   |
| ------------ | -------------------------------------------------------------------------------------- |
| ビルド時     | 変更一覧にある削除原本のページを事前生成する                                           |
| 開発時       | 要求ごとに変更一覧を取得し、一致する原本がなければ404を返す                            |
| 目次         | 見出しに `section-1` からの連番 ID を付け、目次から参照する                            |
| リンク・画像 | [本文の削除内容と同じ変換](../line-diff-display/#削除内容の安全な描画)でテキストにする |
| サイト内検索 | Pagefind の対象から外す                                                                |
| 表示モード   | ON／OFF どちらでも、本文と目次を同じように表示する                                     |

`StarlightPage` には基準側のタイトル（取得できない場合は原本ディレクトリからの相対パス）と `pagefind: false` を合成 frontmatter として渡す。

## 設計判断

| 判断                                       | 理由                                                       | 行わないこと                 |
| ------------------------------------------ | ---------------------------------------------------------- | ---------------------------- |
| コレクションの `filePath` で原本を特定する | カスタムスラッグや `index` でも正しく対応する              | URL から原本パスを逆算する   |
| 状態を属性で渡す                           | 表示モードの絞り込みが、比較を再実行せずに同じ属性を使える | 表示側で変更種別を判定し直す |

## 検証設計

[002-FR-002](../../specs/002_sidebar/#fr-002削除ページの公開範囲) と [005-FR-002](../../specs/005_document-comparison/#fr-002比較対象) に従い、ビルド済みサイトと開発サーバーで確認する。

| 観点                   | 手段       | 確認すること                                                                                                                                                              |
| ---------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 階層の復元             | Vitest     | 自動生成設定の抽出、消えたフォルダーの復元、明示された並びの維持                                                                                                          |
| 変更種別               | Vitest     | 通常・`filesOnly` の両方で、追加・修正・削除が正しい一覧に入ること                                                                                                        |
| 削除項目               | Playwright | 項目の階層、削除ページへの遷移、削除本文の表示                                                                                                                            |
| 削除ページの生成範囲   | Playwright | 標準の除外ファイルと外部原本の `README.md`・`viewer/` 配下は削除項目がなく専用 URL が HTTP 404 となること。対象内はディレクトリ全削除時も項目から基準側の本文を開けること |
| 開発サーバー           | Playwright | 稼働中に原本を編集・復元し、再読み込みで状態が反映・解消されること                                                                                                        |
| ON／OFF との組み合わせ | Playwright | [切り替えの検証設計](../display-mode-switch/#切り替えの検証設計)に従う                                                                                                    |
