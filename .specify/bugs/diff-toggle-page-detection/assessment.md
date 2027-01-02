# パス名によって切り替えボタンの表示対象を誤判定する

- **Slug** `diff-toggle-page-detection`
- **Created** 2026-12-29
- **Source** マスタ仕様・設計・実装の照合
- **Verdict** valid
- **Severity** medium
- **確認** `6ebd2c5` の隔離サイトをビルドし、両ケースで HTTP 200 とボタンの表示状態を確認

## 概要

通常のドキュメントが404ページと判定される場合と、原本のない独自ページがプラグイン生成の削除ページと判定される場合がある。

## 再現手順

1. 日本語ロケールと比較を有効にした Starlight サイトに `src/content/docs/ja/guides/404.md` を作り、基準ブランチにコミットした後、作業ツリーで本文を編集する。
2. `src/pages/ja/guide/diff/deleted/help.astro` に、文書原本を参照しない独自の `StarlightPage` を作る。
3. ビルドしてプレビューを開き、`/ja/guides/404/` と `/ja/guide/diff/deleted/help/` のヘッダーを確認する。

## 実際の結果

前者は HTTP 200 で本文差分も出るが、ボタンが表示されない。後者は HTTP 200 で、原本がなくてもボタンが表示される。

## 期待値

原本がある `/ja/guides/404/` にはボタンが表示され、通常表示と差分表示を切り替えられる。原本のない独自ページにはボタンが表示されない。実際の404ページとプラグインが生成した削除ページも、仕様どおりに判定される。 [003-FR-001](../../../docs/src/content/docs/ja/developer/specs/003_display-mode-switch.md#fr-001切り替えボタンの表示対象と標準配置)

## 関連箇所と修正の観点

現在はエントリーIDの末尾とURLの部分一致で判定している。404、実在する文書、プラグイン生成の削除ページ、独自の合成ページを識別する根拠を設計に定め、4種類を個別に確認する。 [ボタンの表示判定](../../../packages/starlight-diff/src/components/DiffToggle.astro#L10-L22) · [ヘッダーへの組み込み設計](../../../docs/src/content/docs/ja/developer/design/features/displayMode/architecture.md#表示対象と配置)

## 現行実装の再現確認（2026-12-31）

- **分類**: 解消済み
- **根拠**: Chromium で `toggle-header.spec.ts` の通常文書 `guides/404` と、`diff/deleted` を含む独自ページの build/dev ケースが通過。通常文書に toggle があり、合成ページにはなく、削除 archive は正しい状態で表示された（同 spec 24件すべて成功）。

## リファクタリング後の最終確認（2026-12-31）

- **分類**: 解消済み
- **仕様照合**: [003_display-mode-switch FR-001](../../../docs/src/content/docs/ja/developer/specs/003_display-mode-switch.md#fr-001切り替えボタンの表示対象と標準配置) は通常の `guides/404` 文書に表示し、実 404 と原本のない合成ページには表示しない。
- **検証とアサーション**: `toggle-header.spec.ts` の対象 build/dev ケースで、`guides/404` の operable toggle と synthetic `diff/deleted` page の toggle count 0 を確認。全24件成功し、報告の両誤判定を直接検証している。
