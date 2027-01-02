# 翻訳フォールバックの本文差分がサイドバーの変更判定に反映されない

- **Slug** `translation-fallback-sidebar`
- **Created** 2026-12-29
- **Source** マスタ仕様・設計・実装の照合と、翻訳フォールバックの扱いについての利用者判断
- **Verdict** valid
- **Severity** high
- **確認** `6ebd2c5` の隔離サイトで、英語ページの本文差分と、ONにしたときのサイドバー項目の非表示を確認

## 概要

英語ページが日本語原本にフォールバックしていると、日本語原本の変更は英語ページの本文に出るが、英語サイドバーには反映されない。

## 再現手順

1. 日本語を既定の言語として日本語・英語を設定する。サイドバーを自動生成し、プラグインの比較を有効にする。
2. `src/content/docs/ja/primary.md` に本文 `Original primary.` を記載し、英語版の原本を作らず基準ブランチにコミットする。
3. 作業ツリーの日本語原本を `Updated primary.` に変更してビルドする。
4. プレビューで `/en/primary/` を開く。OFFで同ページのサイドバー項目を確認し、ONに切り替える。

## 実際の結果

英語ページの本文に `Updated` の追加差分が出る。英語サイドバーの同じページの項目に `M` が付かず、ONにするとその項目が消える。

## 期待値

ページ自身の原本による変更と、フォールバック先の原本による変更を仕様と受け入れ条件で区別する。英語版の原本がなく、日本語原本の修正が英語ページに表示される場合は、本文に差分が出て、英語サイドバーの項目にも `M` が付き、ONでも残る。独自の英語原本を表示するページは、その原本で判定する。 [サイドバーの変更判定](../../../docs/src/content/docs/ja/developer/specs/002_sidebar.md#fr-001追加修正削除ページの識別と移動) · [ON時の絞り込み](../../../docs/src/content/docs/ja/developer/specs/003_display-mode-switch.md#fr-004差分表示状態に応じた項目の絞り込み)

## 関連箇所と修正の観点

本文は描画中の原本に基づいて比較する。サイドバーはコレクションに実在するIDからリンクを照合するため、フォールバックのURLと表示中の原本が結び付かない。両方が描画対象の原本を参照できるように設計し、同一画面で本文差分・`M`・ON時の可視性をまとめて確認する。独自の翻訳原本がある場合も確認する。 [本文側の原本解決](../../../packages/starlight-diff/src/components/MarkdownContent.astro#L27-L40) · [サイドバー側の照合](../../../packages/starlight-diff/src/sidebar.ts#L40-L50) · [本文の原本対応設計](../../../docs/src/content/docs/ja/developer/design/features/bodyDiff/processing.md#ページと原本の対応) · [サイドバーの照合設計](../../../docs/src/content/docs/ja/developer/design/features/sidebar/processing.md#現在のページ)

## 現行実装の再現確認（2026-12-31）

- **分類**: 確認不能
- **根拠**: 対象シナリオを含む Chromium の `change-markers.spec.ts` は `createModifiedSource` の未解決 import により build 開始時に失敗し、本文・sidebar の期待値まで到達しなかった。同 spec の別ケース通過を解消根拠にはしない。

## リファクタリング後の最終確認（2026-12-31）

- **分類**: 解消済み
- **仕様照合**: [002_sidebar FR-001](../../../docs/src/content/docs/ja/developer/specs/002_sidebar.md#fr-001追加修正削除ページの識別と移動) は fallback 表示時も実際に表示する原本で `M` を判定する。仕様の受け入れ条件は本文差分と sidebar marker の両方を求める。
- **検証とアサーション**: 同一実行の `change-markers.spec.ts` 該当 E2E が成功。本文の追加差分、英語 fallback リンクの `data-starlight-diff="modified"` と `M`、ON 状態での可視性を確認し、独立した英語訳のケースも別テストで通過した。報告の期待値を直接検証している。
- この判定は同日の先行確認「確認不能」を置き換える。リファクタリング後の同一コード状態で該当 E2E が成功した。
