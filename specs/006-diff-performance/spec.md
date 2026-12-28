# 原本比較の性能改善の仕様変更履歴

## 変更履歴

- 2026-12-28：他の要件とのID重複を解消するため、[性能要件](../../docs/src/content/docs/ja/developer/specs/005_document-comparison.md#nfr-001比較処理の性能)をFR-009からNFR-001へ改番した。成功基準は廃止し、同じ目標値を持つ[受け入れ条件](../../docs/src/content/docs/ja/developer/specs/005_document-comparison.md#比較処理の性能-1)に統合した。要件の内容は変更しない。
- 2026-12-21：[比較処理の性能要件](../../docs/src/content/docs/ja/developer/specs/005_document-comparison.md#nfr-001比較処理の性能)と[受け入れ条件](../../docs/src/content/docs/ja/developer/specs/005_document-comparison.md#比較処理の性能-1)を追加。多数の原本を扱う開発サーバーのページ遷移を高速化し、既存の比較タイミングと差分表示の正確性を維持する。代表的な条件で改善前後の応答時間を比較する。
