# Astro の i18n 設定で削除項目が対象言語のサイドバーから消える

- **Slug** `deleted-page-astro-i18n`
- **Created** 2026-12-29
- **Source** マスタ仕様・設計・実装の照合
- **Verdict** valid
- **Severity** high
- **確認** `6ebd2c5` の隔離サイトで、ビルド出力と日本語ページのサイドバーを確認

## 概要

ロケールを Astro の `i18n` で指定すると、言語ディレクトリにあった原本が言語なしの削除ページとして生成され、同じ言語のサイドバーに出ない。

## 再現手順

1. Astro に `i18n: { defaultLocale: 'ja', locales: ['ja'], routing: { prefixDefaultLocale: true } }` を設定する。Starlight 側の `locales` と `defaultLocale` は省略する。
2. プラグインの比較を有効にし、`src/content/docs/ja/guides/old-guide.md` と、別の日本語ページを基準ブランチにコミットする。
3. 作業ツリーで `old-guide.md` を削除してビルドする。残っている日本語ページのサイドバーと、削除ページの出力先を確認する。

## 実際の結果

削除ページは `/diff/deleted/<id>/` に生成され、`/ja/` 配下のページのサイドバーには削除項目が出ない。

## 期待値

削除ページが `/ja/diff/deleted/<id>/` に生成され、日本語サイドバーの `D` 項目から開ける。 [002-FR-001](../../../docs/src/content/docs/ja/developer/specs/002_sidebar.md#fr-001追加修正削除ページの識別と移動) · [削除ページの設計](../../../docs/src/content/docs/ja/developer/design/sidebar-diff-display.md#削除ページの生成)

## 関連箇所と修正の観点

プラグインは Starlight が Astro の設定からロケールを確定する前に `config.locales` を読み、削除原本の分類に使う。Starlight が最終的に使用するロケールと分類を揃え、Astro 側と Starlight 側それぞれに設定した場合のリンクと遷移を確認する。 [ロケールの取得](../../../packages/starlight-diff/src/index.ts#L86-L95) · [削除原本の分類](../../../packages/starlight-diff/src/prepare-diffs.ts#L42-L59) · [サイドバーの言語判定](../../../packages/starlight-diff/src/sidebar.ts#L48-L56)
