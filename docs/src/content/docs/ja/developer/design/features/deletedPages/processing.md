---
title: 処理設計
description: 削除原本から専用 URL とリンク情報を作り、指定された一件の本文と目次を復元する。
sidebar:
  order: 12
---

[サイドバーの仕様](../../../../specs/002_sidebar/)のうち、削除されたページの閲覧を扱う。統合層から比較結果とルート解決を受け取り、削除リンクの準備と、専用ルートでの本文の復元を別々の段階で行う。

## 削除原本と専用 URL

```d2 pad=20 title="削除リンクの準備と専用ページの応答"
direction: down

source: "削除 Document\n原本パスと変更前本文"
metadata: "frontmatter を読み\nリンク情報を組み立てる"
archives: "削除リンクと旧原本"
sidebar: "サイドバー用の一覧"
match: "指定された ID と\nロケールが一致するか" { shape: diamond }
parse: "対象の旧原本だけを解析\n本文と目次を作る"
page: "削除ページ"
missing: "404"

source -> metadata
metadata -> archives: "専用 URL・タイトルなど"
archives -> sidebar: "リンク情報"
archives -> match: "専用ルートの描画時に照合"
match -> parse: "はい"
match -> missing: "いいえ"
parse -> page
```

| リンクに使う値 | 決め方                                                                                                                                                                                                 |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 表示名         | frontmatter のタイトルを使う。取得できない場合は `docsDir` からの相対パスを使う。                                                                                                                      |
| 専用 URL       | 原本キーを base64url にした ID とロケールを使う。ロケールは frontmatter の slug または Astro の既定 entry ID から[統合層のルート解決](../../../overall/architecture/#starlight-のルート解決)で決める。 |
| 親ディレクトリ | `docsDir` からの相対パスを使う。先頭ディレクトリが設定済みのロケールならその部分を除く。                                                                                                               |

ID の原本キーはプロジェクトルート相対パスとする。[サイドバー](../../sidebar/processing/#削除項目の配置)には専用 URL、タイトル、ロケール、元の親ディレクトリを渡す。例えば `ja/developer/specs/002_sidebar.md` の親ディレクトリは `developer/specs/`、直下は `./` となる。カスタム slug のロケールや階層は、この親ディレクトリの決定に使わない。

<a id="削除ページの生成"></a>

## ページの生成

開発時のルート解決と静的ビルドの列挙は同じ ID とロケールを使う。静的ビルドではルートパラメーターに加え、Astro が正規化する前のキーを props に保持する。

旧本文の変換には[共有の本文処理](../../../overall/architecture/#本文処理の共有)を使う。旧見出しに連番の ID を付け、タイトルと目次を `StarlightPage` に渡す。ページ全体を Pagefind の対象外にする。

`Astro.locals.starlightDiffDeletedPage` で[表示モード](../../displaymode/ui/#表示対象と配置)に削除ページを伝える。ページの CSS は OFF で見出し・旧本文・大小両方の目次を隠し、同じ URL に案内を表示する。
