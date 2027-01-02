# D2図の差分表示の設計作業記録

## 変更履歴

- 2027-01-02 要件交渉で合意した設計方針を記録した。採用技術、Gitの行差分から対象要素を特定する方式、パーサーの制約は[D2図の差分表示の技術方針](../../docs/src/content/docs/ja/developer/design/features/bodyDiff/processing.md#d2-図の差分表示)を参照。判断の根拠は[技術調査・PoCの最終確認](./research/d2-diff-final-review.md)を参照。
- 2027-01-02 途中レビュー後、位置の引き継ぎ、同版のD2.jsへの描画設定の明示共有、`bodyDiff`から`d2Diff/api`への直接接続、省略可能なpeer依存を[暫定アーキテクチャ](./architecture.md)に反映した。[Astro連携のPoC結果](./research/d2-diff-architecture-poc.md)

## 未決事項

- 図の対応づけと挿入位置、共有する描画設定の範囲、旧内容の隔離、製品組み込み時の配布と性能を確認する。[追加検証が必要な設計事項](./architecture.md#追加検証が必要な設計事項)
- 要素単位の対応範囲、図全体比較の保証、ラベルの表示粒度と松の採否、読み上げ、性能目標を判断する。[要件交渉が必要な事項](./architecture.md#要件交渉が必要な事項) · [後続の設計で扱う事項](./architecture.md#後続の設計で扱う事項)
