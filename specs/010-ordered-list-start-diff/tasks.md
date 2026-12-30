# タスク：番号付きリスト開始番号の差分

[仕様変更履歴](spec.md) · [設計変更履歴](plan.md) · [品質記録](reviews/quality.md)

- [x] T001 マスタ仕様・設計と実装前の問題モデルを確定し、独立設計レビューを完了する。 <!-- depends: none -->
- [x] T002 [本文差分テスト](../../packages/starlight-diff/src/presentation/starlight/render-body-diff.test.ts) と [ブラウザーテスト](../../packages/starlight-diff/tests/003-display-mode/ordered-list-browser.spec.ts)で、変更前後の開始番号と ON／OFF の切り替えを確認する。 <!-- depends: T001 -->
- [x] T003 既存のリスト編集とインラインマーカーで実装し、固定テストを通して実装・テストの独立レビューを完了する。 <!-- depends: T002 -->
- [x] T004 FR別E2E、全回帰、ブラウザーと性能を確認し、レビュー・検証結果を記録する。 <!-- depends: T003 -->
- [x] T005 意味のある単位でコミットし、ブランチを push して [PR #26](https://github.com/Ryuta1005/starlight-diff/pull/26) を作成する。 <!-- depends: T004 -->

