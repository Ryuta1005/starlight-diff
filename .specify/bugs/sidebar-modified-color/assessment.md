# 修正ページのサイドバー項目に橙系の文字色が使われる

- **Slug** `sidebar-modified-color`
- **Created** 2026-12-29
- **Source** 現行設計・実装とマスタ仕様の照合
- **Verdict** invalid（黄〜橙系のいずれも許容することを確認）
- **確認** Astro 7.5.2、Starlight 0.43.4 の開発者ガイドをビルドし、Chromium で明暗両テーマの計算済みスタイルを確認

## 概要

当初の仕様は黄色と記載していた。標準の Starlight テーマでは橙系の文字と `M` が表示される。利用者の確認を受け、黄〜橙系を許容するように仕様の記載を更新した。

## 再現手順

1. Starlight の標準テーマで比較を有効にし、基準ブランチにある文書の本文を編集する。
2. ビルドしたサイトでサイドバーを開き、`M` が付くリンク（現在開いているページ以外）を選ぶ。
3. 明・暗それぞれのテーマで、リンクの計算済みの `color` と `--sl-color-orange-high` を解決した色を比べる。

## 実際の結果

文字色は両テーマで橙のトークンと一致する。確認時の値は明テーマが `rgb(115, 82, 13)`、暗テーマが `rgb(249, 232, 195)`。

## 期待値

修正ページの項目を黄〜橙系の文字と左側の `M` で識別できる。 [002-FR-001](../../../docs/src/content/docs/ja/developer/specs/002_sidebar.md#fr-001追加修正削除ページの識別と移動)

## 関連箇所

修正リンクの CSS は橙の変数を先に参照し、黄の変数をフォールバックに指定する。 [修正項目のCSS](../../../packages/starlight-diff/src/components/sidebar-diff.css#L7-L11) · [項目の状態設計](../../../docs/src/content/docs/ja/developer/design/sidebar-diff-display.md#項目に付ける状態)
