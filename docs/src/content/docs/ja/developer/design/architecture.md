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

| 入力 | 担当 | 出力 |
| --- | --- | --- |
| 基準ブランチ、原本ルート、選択条件 | [comparison](../git-comparison/) | 現存原本の索引と削除原本の一覧 |
| 表示する原本の変更、位置情報付き HTML | [body-diff](../line-diff-display/) | 現在の本文に変更箇所を示した HTML |
| 削除原本 | [deleted-pages](../sidebar-diff-display/#削除ページの生成) | 専用 URL とリンク情報、指定された一件の本文・目次 |
| 現在のルート、変更種別、削除リンク | [sidebar](../sidebar-diff-display/) | 変更の印と削除グループを加えた標準の項目 |
| 初期値・保存値・読者の操作 | [display-mode](../display-mode-switch/) | ページ全体の表示状態、ボタンと読み上げ情報 |

比較に Astro や HTML の型を持ち込まない。本文と削除ページは、過去の Markdown を静的な要素に変換する処理を共有する。サイドバーは過去の本文を解析しない。各機能のスタイルが共通の表示状態を参照する。

## ビルド時と開発時の流れ

|                            | 開発サーバー                                               | 静的ビルド                                   |
| -------------------------- | ---------------------------------------------------------- | -------------------------------------------- |
| 基準の確定                 | ページ要求ごと                                             | `astro:build:start` で一度                   |
| 比較結果の共有             | 同じ要求の本文とサイドバーで共有。次の要求には持ち越さない | サーバー用の仮想モジュールから各ページが参照 |
| 原文を変更せず基準だけ更新 | 次の再読み込みで反映                                       | 次のビルドで反映                             |

Astro が再利用する HTML に比較結果を焼き込まない。変更行は、位置情報を持つ本文を `MarkdownContent` が受け取った時点で適用する。基準ブランチの監視やキャッシュの強制クリアは不要になる。

## プラグイン設定

[公開設定](../../specs/004_plugin-configuration/#設定項目)のうち、`baseBranch` の省略で比較を無効にする。手動配置したボタンが無効状態を判別できるよう内部設定だけは供給する。空白だけのブランチ名は比較エラー、boolean 以外の `defaultVisible` は設定エラーとする。

有効時は Markdown 変換、本文、ヘッダー、テーマ選択、CSS、初期状態と操作用スクリプトを登録し、既存のコンポーネントを包む。ルート middleware が使えるときはサイドバーと削除ページのルートも登録する。初期表示が OFF でも比較する。

### Starlight のルート解決

現在のページは `Astro.locals.starlightRoute` の原本を使う。サイドバーには全ルート、削除ページには既定 ID・ロケール・URL の解決が必要になる。公開 API で得られない値は、サーバー用の仮想モジュール内で Astro の `getContentEntryIdAndSlug` と Starlight の routing・slugs・format-path に接続する。互換性はカスタムスラッグ、翻訳、ファイル出力の統合テストで確認する。

## ブラウザーとの境界

ブラウザーには描画したページと、切り替えに必要な初期設定だけを渡す。Git クライアント、比較データ、原本の絶対パスをクライアントへ配布しない。OFF は表示の切り替えなので、公開サイトの HTML から過去の文言を秘匿する機能には使えない。

## 技術構成

対応バージョンはプラグインの `package.json` の peerDependencies に従う。標準の Sätteri で位置を取得し、Git 操作には simple-git、ファイル選択には picomatch、表示語の比較と再作成原本の差分には jsdiff を使う。Sätteri で読み取った HTML は HAST で編集し、hast-util-to-html で出力する。
